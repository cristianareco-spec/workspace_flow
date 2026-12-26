/**
 * O Debug do app com um motor de mentira: responde como electron/debug.cjs, com o que a loja de exemplo trouxe
 * (public/debug-exemplo), e o teste manda no resto por `window.__f.debug`. A página de entrar também é de mentira: o
 * `webview` só existe no app, então aqui ele ganha os mesmos avisos e métodos que a tela usa.
 * `pedeEntrada`: true para o sistema inteiro, ou a lista dos caminhos que pedem. `responde`: a prova de um caminho, no lugar da do exemplo.
 * `naoAbre`: os caminhos em que a janela do trama falha, sem que o sistema tenha culpa.
 */
const { abrirTela } = require('./ponte-tela.cjs');

/** Roda dentro da página, antes do app. */
function motorDeMentira(F, cfg) {
  const x = cfg.debug ?? {}, dorme = (ms) => new Promise((r) => setTimeout(r, ms)), copia = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const D = F.debug = { protegido: true, config: { guardar: 'cifrado', fotos: true }, sistemas: [], resultados: {}, pede: '', recusou: false, webCarrega: 200, status: 200, falha: null, visita: 60, depois: [], pedeEntrada: false, negaComecar: '', visitas: [], temChave: false, fresca: true, lendo: 250, chamada: 40, semApi: false, naApi: null, ...x };
  const provas = fetch('/debug-exemplo/provas.json').then((r) => r.json()), foto = async (k, m) => { const r = await fetch(`/debug-exemplo/${k}${m ? '-p' : ''}.jpg`); return new Uint8Array(await r.arrayBuffer()); }, valendo = new Map(); let n = 0;
  const acha = (id) => { const s = D.sistemas.find((y) => y.id === id); if (!s) throw new Error('Este sistema não está mais no Debug.'); return s; };
  window.trama.debug = {
    estado: async () => { await dorme(20); if (D.erro) throw new Error(D.erro); return copia({ protegido: D.protegido, config: D.config, sistemas: D.sistemas }); },
    config: async (c) => { F.reg('debug.config', c); return copia(D.config = c); },
    guardar: async (s) => { F.reg('debug.guardar', copia(s)); const i = D.sistemas.findIndex((y) => y.id === s.id), novo = { ...s, ...(D.sistemas[i]?.visto ? { visto: D.sistemas[i].visto } : {}) }; if (i < 0) D.sistemas.push(novo); else D.sistemas[i] = novo; return copia(novo); },
    apagar: async (id) => { F.reg('debug.apagar', id); D.sistemas = D.sistemas.filter((s) => s.id !== id); }, esvaziar: async () => { F.reg('debug.esvaziar'); D.sistemas = []; D.resultados = {}; },
    entrada: async (id) => { F.reg('debug.entrada', id); return { particao: `trama-debug-${id}`, url: acha(id).url }; },
    entradaOlhar: async (id) => ({ pede: D.pede, dentro: !D.pede && D.dentro !== false, url: D.onde ?? acha(id).url, recusou: D.recusou }), entrou: async (id) => { F.reg('debug.entrou', id); D.pedeEntrada = false; if (D.negaEntrou) throw new Error(D.negaEntrou); },
    porteiro: async (id, u) => { F.reg('debug.porteiro', id, u); D.status = 200; }, sair: async (id) => { F.reg('debug.sair', id); },
    comecar: async (id, o) => { F.reg('debug.comecar', id, copia(o)); await dorme(10); if (D.negaComecar) throw new Error(D.negaComecar); const vez = `v${++n}`; valendo.set(vez, id); const a = acha(id).api; return { vez, vias: 2, limite: acha(id).limite, ...(a ? { api: { chave: a.entrada !== 'chave' || D.temChave, fresca: D.fresca } } : {}) }; },
    visitar: async (vez, url) => {
      const p = await provas, c = new URL(url).pathname; D.visitas.push(c); await dorme(typeof D.visita === 'number' ? D.visita : D.visita[c] ?? 60); if (!valendo.has(vez)) throw new Error('A visita parou.'); if (D.naoAbre?.includes(c)) throw new Error('O trama não conseguiu abrir esta tela.');
      const base = acha(valendo.get(vez)).url, casa = new URL(base).origin;
      if (D.pedeEntrada === true || D.pedeEntrada?.includes?.(c)) return { url, quando: Date.now(), ms: 100, status: 200, foi: `${casa}/entrar`, olhar: { letras: 30, vazia: false, senha: true, larg: 1280, alt: 800, resposta: 20, montou: 40, cortados: [], vazando: [], porCima: [], imagens: [], estranhos: [], semNome: [], nSemNome: 0, apagados: [], nApagados: 0 }, links: [], erros: [], avisos: [], pedidos: [], arquivos: [], segurados: [], chaves: [] };
      if (D.responde?.[c]) return { url, quando: Date.now(), ms: 100, status: 200, foi: url, links: [], erros: [], avisos: [], pedidos: [], arquivos: [], segurados: [], chaves: [], ...copia(D.responde[c]) };
      if (D.falha) return { url, quando: Date.now(), ms: 100, falhou: D.falha, erros: [], avisos: [], pedidos: [], arquivos: [], segurados: [], chaves: [] };
      const t = (D.depois.includes(c) && p.depois[c]) || p.antes[c]; if (!t) return { url, quando: Date.now(), ms: 100, status: 404, foi: url, links: [], erros: [], avisos: [], pedidos: [], arquivos: [], segurados: [], chaves: [] };
      return { ...JSON.parse(JSON.stringify(t).replaceAll(p.casa, casa)), url, foi: url, quando: Date.now(), ...(t.foto && D.config.fotos ? { mini: await foto(t.foto, true) } : { foto: undefined }) };
    },
    // a API: a descrição que a loja publica e o que cada chamada respondeu ao motor de verdade. `semApi`: ela não publica nada. `naApi`: toda chamada responde isto
    apiLer: async (id, url, o) => { F.reg('debug.apiLer', id, url ?? '', copia(o)); await dorme(D.lendo); if (D.semApi) return { olhei: 24 }; const { api } = await provas, dela = `${new URL(acha(id).url).origin}/api/openapi.json`; return !url || url === dela ? { url: dela, texto: api.texto, olhei: 3 } : { url, status: 404, olhei: 1 }; },
    apiParar: async (id) => { F.reg('debug.apiParar', id); },
    apiChave: async (id, c) => { F.reg('debug.apiChave', id, copia(c)); D.temChave = !!c; return c ? 'disco' : ''; },
    apiChamar: async (vez, o) => { F.reg('debug.apiChamar', o.url); await dorme(D.chamada); if (!valendo.has(vez)) throw new Error('A visita parou.'); if (D.naApi) return copia(D.naApi); const { api } = await provas, c = new URL(o.url).pathname; return copia((D.depois.includes(c) && api.depois[c]) || api.antes[c] || { ms: 30, status: 404 }); },
    parar: async (vez) => { F.reg('debug.parar', vez); valendo.delete(vez); }, foto: async (_id, k, qual) => foto(k, qual === 'mini'), resultado: async (id) => D.resultados[id] ?? null,
    guardarResultado: async (id, json, fotos) => { F.reg('debug.resultado', id, json.length, fotos?.length); D.resultados[id] = json; const visto = Date.now(), s = D.sistemas.find((y) => y.id === id); if (s) s.visto = visto; return { onde: D.config.guardar === 'memoria' ? 'memoria' : 'disco', visto }; },
  };
  // a janela do sistema que pergunta se a IA pode ver: o teste responde por `libera`
  window.trama.agente.permitir = async (root, acao, via) => { F.reg('agente.permitir', root, acao, via); return D.libera !== false; };
  // a IA conectada responde o que o teste disser (`ia`), depois de `iaMs`
  if (D.ia !== undefined) window.trama.agents.run = async (r) => { F.reg('agents.run', r.agent, r.prompt); await dorme(D.iaMs ?? 400); if (D.iaErro) throw new Error(D.iaErro); return { text: D.ia }; };
  // a página do sistema: os avisos que o webview do app dá, na mesma ordem
  const liga = (w) => {
    if (w.dataset.falso) return; w.dataset.falso = '1'; const da = (n, e = {}) => w.dispatchEvent(Object.assign(new Event(n), e)); w.getURL = () => D.onde ?? w.getAttribute('src'); w.getWebContentsId = () => 7; w.canGoBack = w.canGoForward = () => false; w.getTitle = () => 'Página';
    const abre = async () => { da('did-start-loading'); await dorme(D.webCarrega); if (D.webErro) { da('did-fail-load', { errorCode: -102, isMainFrame: true, errorDescription: D.webErro }); da('did-stop-loading'); return; } da('dom-ready'); da('did-navigate', { httpResponseCode: D.status }); da('did-stop-loading'); w.innerHTML = D.pagina ?? ''; };
    w.reload = () => void abre(); w.loadURL = async () => { await abre(); }; void abre();
  };
  new MutationObserver((l) => { for (const m of l) for (const x of m.addedNodes) if (x.nodeType === 1) for (const w of [...(x.matches('webview') ? [x] : []), ...x.querySelectorAll('webview')]) liga(w); }).observe(document, { childList: true, subtree: true });
}
const PAGINA = '<div style="position:absolute;inset:0;display:grid;place-items:center;background:#F3F6F5;font:14px Inter,sans-serif;color:#1B2B26"><form style="display:grid;gap:10px;width:300px;padding:28px;border-radius:14px;background:#fff;box-shadow:0 1px 3px rgb(0 0 0/.12)"><b style="font-size:20px">Loja de exemplo</b><span>Entre com a sua conta.</span><input placeholder="E-mail" style="height:36px;border:1px solid #ccd;border-radius:8px;padding:0 10px"><input type="password" placeholder="Senha" style="height:36px;border:1px solid #ccd;border-radius:8px;padding:0 10px"><span style="height:36px;border-radius:8px;background:#0F3D2E;color:#fff;display:grid;place-items:center">Entrar</span></form></div>';
/** Um sistema já cadastrado. */
const sistema = (id, x = {}) => ({ id, nome: `Sistema ${id}`, url: `https://staging.${id}.test/`, ambiente: 'teste', liberados: [], limite: 60, lembrar: false, ...x });
/** Abre o trama em /debug com o motor de mentira. `debug`: o que o teste quer diferente. */
const abrirDebug = (nav, { debug = {}, onde = '/debug', cfg = {}, ...o } = {}) => abrirTela(nav, { montar: motorDeMentira, onde, w: 1366, h: 768, ...o, cfg: { ...cfg, debug: { pagina: PAGINA, ...debug } } });
module.exports = { abrirDebug, motorDeMentira, sistema, PAGINA };
