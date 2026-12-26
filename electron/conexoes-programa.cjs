/**
 * A conexão que é um programa deste computador (0.47): Playwright, Firebase, Docker… O trama abre o programa oficial e conversa com ele
 * pela entrada e pela saída, uma mensagem por linha. Quem usa vê o mesmo que na conexão pela internet: listar e chamar.
 * Ele só abre no primeiro pedido, fecha com a conversa ou a tarefa que o abriu, e leva junto o que ele abriu.
 */
const { spawn, execFile } = require('node:child_process');
const { VERSAO, curto } = require('./conexoes-entrada.cjs'), { ANTIGAS, LIMITE, ferramentasDe, respostaDe } = require('./conexoes-cliente.cjs'), { lancar } = require('./caminhos.cjs');

const erro = (m, mais) => Object.assign(new Error(m), mais);
/** `inicio`: quanto esperar por ele. Na primeira vez o npm ainda baixa o programa. */
function criarPrograma({ arquivo, args = [], env, cwd, nome = 'O programa', versao = '0', inicio = 180_000, win = process.platform === 'win32', aoErro = () => {} }) {
  const quem = { name: 'Trama', version: versao }, espera = new Map(); let p = null, pronto = null, novo = false, seq = 0, disse = '', fechado = false;
  const manda = (o) => { if (p?.stdin.writable) p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...o })}\n`); };

  function matar(x) {
    if (x.exitCode !== null || x.signalCode) { if (win) return; } // no Linux e no Mac, quem ele abriu ainda pode estar no grupo dele
    if (win) execFile('taskkill', ['/pid', String(x.pid), '/T', '/F'], { windowsHide: true }, () => {}); else try { process.kill(-x.pid, 'SIGKILL'); } catch { /* já saíram todos */ }
  }
  function abrir() {
    const [file, a, op] = lancar(arquivo, args); let resto = '', peso = 0; disse = '';
    const x = spawn(file, a, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, detached: !win, ...op }); p = x;
    const acabou = (m) => { if (p !== x) return; p = null; pronto = null; for (const e of espera.values()) e.nao(erro(m, { saiu: true })); espera.clear(); };
    x.stdin.on('error', () => {}); x.stderr.on('data', (b) => { const t = String(b); disse = (disse + t).slice(-4000); aoErro(t); });
    x.stdout.setEncoding('utf8'); x.stdout.on('data', (t) => {
      resto += t; peso = resto.length; if (peso > LIMITE) { matar(x); return acabou(`${nome} respondeu com uma linha grande demais, e o trama fechou o programa.`); }
      let i; while ((i = resto.indexOf('\n')) >= 0) { const l = resto.slice(0, i).trim(); resto = resto.slice(i + 1); if (!l.startsWith('{')) continue; let m; try { m = JSON.parse(l); } catch { continue; } chegou(m); }
    });
    x.on('error', (e) => acabou(e.code === 'ENOENT' ? `Não achei o programa de ${nome} neste computador.` : `${nome} não abriu: ${curto(e.message)}`));
    x.on('exit', (cod) => { if (p !== x) return; if (!win) matar(x); const l = disse.split(/\r?\n/).map((v) => curto(v, 220)).filter(Boolean); acabou(`${nome} fechou${cod ? ` com o código ${cod}` : ''}.${l.length ? ` Ele disse: ${(l.filter((v) => /error|erro|not found|falta|missing|denied/i.test(v)).at(-1) ?? l.at(-1))}` : ''}`); });
  }
  function chegou(m) {
    if (typeof m?.method === 'string') { if (m.id !== undefined) manda({ id: m.id, ...(m.method === 'ping' ? { result: {} } : { error: { code: -32601, message: 'Method not found' } }) }); return; }
    const e = espera.get(m?.id); if (!e) return; espera.delete(m.id); if (m.error) e.nao(erro(curto(m.error.message, 600) || 'O programa recusou o pedido.', { codigo: Number(m.error.code) || -1 })); else e.sim(m.result && typeof m.result === 'object' ? m.result : {});
  }
  /** Um pedido e a resposta dele. Cancelado ou atrasado, o programa fica sabendo. */
  const pede = (method, params, { sinal, prazo = 60_000 } = {}) => new Promise((sim, nao) => {
    if (sinal?.aborted) return nao(erro('Pedido cancelado.', { cancelado: true })); const id = ++seq; let relogio;
    const solta = () => { clearTimeout(relogio); sinal?.removeEventListener('abort', parar); espera.delete(id); }, larga = (e) => { solta(); if (method !== 'initialize') manda({ method: 'notifications/cancelled', params: { requestId: id } }); nao(e); }, parar = () => larga(erro('Pedido cancelado.', { cancelado: true }));
    espera.set(id, { sim: (v) => { solta(); sim(v); }, nao: (e) => { solta(); nao(e); } }); relogio = setTimeout(() => larga(erro(`${nome} não respondeu a tempo.`, { lento: true })), prazo); sinal?.addEventListener('abort', parar, { once: true });
    manda({ id, method, params: novo ? { ...params, _meta: { 'io.modelcontextprotocol/protocolVersion': VERSAO, 'io.modelcontextprotocol/clientCapabilities': {}, 'io.modelcontextprotocol/clientInfo': quem } } : params });
  });
  /** Abre e se apresenta. A abertura é de todos os pedidos: quem cancela o seu não derruba a dos outros. */
  const ligar = () => (pronto ??= (async () => {
    novo = false; abrir(); const meu = p;
    try {
      const r = await pede('initialize', { protocolVersion: ANTIGAS[0], capabilities: {}, clientInfo: quem }, { prazo: inicio }); if (!ANTIGAS.includes(r.protocolVersion)) throw erro(`${nome} fala uma versão do MCP que o trama não conhece.`); manda({ method: 'notifications/initialized' });
    } catch (e) { if (e.codigo === -32022 || e.codigo === -32601) { novo = true; return; } if (p === meu) { p = null; pronto = null; } matar(meu); throw e; }
  })());
  async function pedir(method, params, o) { if (fechado) throw erro(`${nome} já foi fechado.`); await ligar(); return pede(method, params, o); }

  return {
    async listar(o) { const l = [], visto = new Set(); let cursor; for (let i = 0; i < 40; i++) { const r = await pedir('tools/list', cursor === undefined ? {} : { cursor }, { prazo: 30_000, ...o }); l.push(...ferramentasDe(r.tools, visto)); if (typeof r.nextCursor !== 'string' || !r.nextCursor || r.nextCursor === cursor) break; cursor = r.nextCursor; } return l.slice(0, 600); },
    async chamar(name, a = {}, o = {}) { let r; try { r = await pedir('tools/call', { name, arguments: a }, { prazo: 180_000, ...o }); } catch (e) { if (e.codigo) return { content: [{ type: 'text', text: e.message }], isError: true }; throw e; } return respostaDe(r); },
    ligado: () => !!p,
    fechar() { fechado = true; const x = p; p = null; pronto = null; for (const e of espera.values()) e.nao(erro(`${nome} foi fechado.`, { saiu: true })); espera.clear(); if (!x) return; try { x.stdin.end(); } catch { /* já saiu */ } matar(x); },
  };
}
module.exports = { criarPrograma };
