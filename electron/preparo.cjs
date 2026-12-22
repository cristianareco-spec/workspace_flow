// Primeira abertura (0.41): acha os programas deste computador, instala e abre a conta de cada um.
//
// - A lista e os comandos ficam em electron/programas.cjs. A tela manda só o nome do programa.
// - Instalar e entrar acontecem num terminal do próprio trama, à vista: a pessoa lê, digita e pode fechar.
// - Cada resposta chega assim que o programa responde: quem é rápido aparece antes, ninguém espera o mais lento.
// - O trama não lê senha nem chave. Pergunta ao programa se ele está logado e guarda só "sim" ou "não".
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { LISTA, POR_ID, comoInstalar } = require('./programas.cjs');

const versaoDe = (t) => /\d+\.\d+(?:\.\d+)?/.exec(String(t))?.[0] ?? '';
const antes = (v, min) => { const n = v.split('.').map(Number); return !!v && (n[0] < min[0] || (n[0] === min[0] && (n[1] ?? 0) < min[1])); };

/**
 * `achar(bin, forcar)` devolve o caminho do programa; `rodar(file, args, ms)` roda e devolve { cod, out };
 * `abrir(id, o)` abre um terminal do trama (electron/terminal.cjs); `arquivo(id)` diz se existe login guardado no
 * jeito antigo, que só o programa abre.
 */
function criarPreparo({ plat = process.platform, casa, achar, rodar, abrir, esquecer = () => {}, arquivo = () => false, lancar = (f, a) => [f, a], aoMudar = () => {}, vigia = 3000, desiste = 10 * 60_000 }) {
  const win = plat === 'win32';
  const m = new Map(LISTA.map((p) => [p.id, { id: p.id, estado: 'procurando' }]));
  const vez = new Map(), abertos = new Map(), antigo = new Set(); // vez: a resposta atrasada de uma pergunta velha não vale
  let seq = 0;
  const lista = () => LISTA.map((p) => m.get(p.id));
  const por = (id, x) => { const y = { ...m.get(id), ...x }; for (const k of Object.keys(y)) if (y[k] === undefined) delete y[k]; if (JSON.stringify(y) !== JSON.stringify(m.get(id))) { m.set(id, y); aoMudar(y); } return y; };
  // o que instala os outros (npm, winget, brew) é perguntado uma vez por rodada: no Windows essa busca é lenta
  let sabe = new Map(), ate = 0;
  const tem = (b) => { if (Date.now() > ate) { sabe = new Map(); ate = Date.now() + 5000; } if (!sabe.has(b)) sabe.set(b, !!achar(b)); return sabe.get(b); };
  /** O que precisa existir antes de instalar; 'site' quando não há comando para este sistema. */
  const antesDe = (id) => { const c = comoInstalar(id, plat, tem); return c.linha ? undefined : c.precisa ?? 'site'; };

  /** Confere um programa. `quieto` não volta a dizer "Procurando": quem já apareceu na tela não pisca. */
  async function conferir(id, { forcar = false, quieto = true } = {}) {
    const p = POR_ID.get(id), n = ++seq; vez.set(id, n);
    const vale = () => vez.get(id) === n;
    if (!quieto) por(id, { estado: 'procurando' });
    const f = achar(p.bin, forcar);
    if (!f) { if (vale()) por(id, { estado: 'falta', versao: undefined, precisa: antesDe(id) }); return m.get(id); }
    const r = (args, ms = 15000) => rodar(f, args, ms).catch(() => ({ cod: -1, out: '' }));
    const v = await r(['--version'], 10000), versao = versaoDe(v.out);
    // o arquivo existe e não roda (instalação pela metade, atalho quebrado): instalar de novo resolve
    if (v.cod !== 0 && !versao) { if (vale()) por(id, { estado: 'falta', versao: undefined, precisa: antesDe(id) }); return m.get(id); }
    if (p.minimo && antes(versao, p.minimo)) { if (vale()) por(id, { estado: 'velho', versao, precisa: antesDe(id) }); return m.get(id); }
    let estado = p.conta ? await p.conta(r, { arquivo }) : 'pronto';
    if (estado === 'entrar-antigo') { antigo.add(id); estado = 'entrar'; } else antigo.delete(id);
    if (vale()) por(id, { estado, versao: versao || undefined, precisa: undefined });
    return m.get(id);
  }
  /** Pergunta a todos ao mesmo tempo. Um respiro entre as buscas deixa a janela responder no meio. */
  async function conferirTodos({ forcar = false, quieto = true } = {}) {
    if (forcar) achar('git', true);
    await Promise.all(LISTA.map((p, i) => new Promise((r) => setTimeout(r, i * 15)).then(() => conferir(p.id, { quieto }))));
    return lista();
  }

  const ultimo = new Map(); // o terminal de cada programa: um novo a cada vez, e o anterior é esquecido
  const terminalDe = (id) => ultimo.get(id);
  /** Instala ou abre a conta, num terminal do trama. Devolve onde ele está. */
  function rodarNaTela(id, acao) {
    const p = POR_ID.get(id); if (!p || !['instalar', 'entrar'].includes(acao)) throw new Error('Pedido inválido.');
    if (abertos.has(id)) return m.get(id);
    let file, args, nome;
    if (acao === 'instalar') {
      const c = comoInstalar(id, plat, tem);
      if (!c.linha) throw new Error(c.precisa === 'node' ? 'Este agente precisa do Node.js. Instale em nodejs.org, feche e abra o trama, e tente de novo.' : 'Neste computador, instale pela página oficial.');
      nome = c.linha;
      [file, args] = win ? ['powershell.exe', ['-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', `Write-Host '> ${c.linha.replace(/'/g, "''")}' -ForegroundColor DarkGray; ${c.linha}`]]
        : [fs.existsSync('/bin/bash') ? '/bin/bash' : '/bin/sh', ['-c', `printf '\\033[2m$ %s\\033[0m\\n' '${c.linha.replace(/'/g, "'\\''")}'; ${/\|/.test(c.linha) && fs.existsSync('/bin/bash') ? 'set -o pipefail; ' : ''}${c.linha}`]];
    } else {
      if (!p.entrar) throw new Error('Este programa não usa conta.');
      const f = achar(p.bin); if (!f) throw new Error('Instale antes de entrar na conta.');
      const a = antigo.has(id) && p.entrarAntigo ? p.entrarAntigo : p.entrar;
      nome = [p.bin, ...a].join(' '); [file, args] = lancar(f, a);
    }
    if (ultimo.has(id)) esquecer(ultimo.get(id));
    ultimo.set(id, `preparo-${id}-${++seq}`);
    const x = { acao, fim: Date.now() + desiste }; abertos.set(id, x);
    const acabou = (saiu) => {
      if (abertos.get(id) !== x) return;
      clearInterval(x.timer); abertos.delete(id);
      // instalar muda as pastas do sistema: procura de novo em todas
      void conferir(id, { forcar: acao === 'instalar' }).then(({ estado }) => {
        if (abertos.has(id)) return;
        // terminou sem erro e não mudou nada também conta como não deu certo: a pessoa lê o motivo no terminal
        const deu = estado === 'pronto' || (saiu === 0 && (acao === 'instalar' ? !['falta', 'velho'].includes(estado) : estado === 'instalado'));
        por(id, { rodando: deu ? undefined : { acao, terminal: terminalDe(id), saiu: saiu || 1 } });
      });
    };
    try { x.t = abrir(terminalDe(id), { file, args, cwd: casa, nome, aoTexto: () => {}, aoSair: acabou }); } catch (e) { abertos.delete(id); throw e; }
    // alguns programas continuam abertos depois do login: confere de tempos em tempos e fecha quando deu certo
    x.timer = setInterval(() => {
      if (Date.now() > x.fim) { clearInterval(x.timer); return; }
      if (acao !== 'entrar' || x.vendo) return;
      x.vendo = true;
      void conferir(id).then((y) => { x.vendo = false; if (y.estado === 'pronto' && abertos.get(id) === x) { try { x.t.kill(); } catch { /* já fechou */ } } });
    }, vigia);
    return por(id, { rodando: { acao, terminal: terminalDe(id) } });
  }
  /** A pessoa fechou o terminal: para o que estava rodando e volta ao estado de antes. */
  function parar(id) {
    const x = abertos.get(id); if (!x) { if (m.get(id)?.rodando) por(id, { rodando: undefined }); return; }
    clearInterval(x.timer); abertos.delete(id); try { x.t.kill(); } catch { /* já fechou */ }
    por(id, { rodando: undefined }); void conferir(id);
  }
  const fechar = () => { for (const x of abertos.values()) { clearInterval(x.timer); try { x.t.kill(); } catch { /* */ } } abertos.clear(); };
  return { lista, conferir, conferirTodos, rodar: rodarNaTela, parar, fechar };
}

/** Login guardado do jeito antigo. A resposta é só "tem" ou "não tem": nada do que está lá dentro sai daqui. */
function temLogin(id, casa, env = process.env) {
  const ha = (...p) => fs.existsSync(path.join(...p));
  const conta = (f) => { try { return /"oauthAccount"\s*:\s*\{/.test(fs.readFileSync(f, 'utf8')); } catch { return false; } }; // no Mac a senha fica no sistema e só a conta aparece aqui
  if (id === 'codex') return ha(env.CODEX_HOME || path.join(casa, '.codex'), 'auth.json');
  if (id === 'gemini') return ['oauth_creds.json', 'google_accounts.json'].some((f) => ha(casa, '.gemini', f));
  if (id === 'claude') return ha(env.CLAUDE_CONFIG_DIR || path.join(casa, '.claude'), '.credentials.json') || conta(path.join(casa, '.claude.json'));
  return false;
}

/** Liga à janela do trama. */
function setup({ getMain, terminal }) {
  const { app, ipcMain, shell } = require('electron');
  const { acharPrograma, envComPath, esquecerFaltas, lancar } = require('./caminhos.cjs');
  const HOME = require('node:os').homedir();
  const rodar = (file, args, ms) => new Promise((res) => {
    const [cmd, a] = lancar(file, args);
    // sem isto alguns programas abrem o navegador ou tentam se atualizar só porque alguém perguntou a versão
    const env = { ...envComPath(), NO_OPEN_BROWSER: '1', NO_COLOR: '1', DISABLE_AUTOUPDATER: '1' };
    const p = execFile(cmd, a, { cwd: HOME, timeout: ms, windowsHide: true, maxBuffer: 1 << 20, env }, (err, out, se) => res({ cod: err ? (typeof err.code === 'number' ? err.code : -1) : 0, out: `${out}\n${se}` }));
    p.stdin?.end();
  });
  const p = criarPreparo({
    casa: HOME, rodar, lancar, arquivo: (id) => temLogin(id, HOME), esquecer: terminal.esquecer,
    achar: (bin, forcar) => { esquecerFaltas(bin); return acharPrograma(bin, [], forcar); },
    abrir: (id, o) => terminal.abrir(id, { ...o, env: envComPath(), preset: 'preparo' }),
    aoMudar: (x) => { const w = getMain(); if (w && !w.isDestroyed()) w.webContents.send('preparo:mudou', x); },
  });
  let visto = 0, indo = null;
  const h = (nome, fn) => ipcMain.handle(`preparo:${nome}`, (e, ...a) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); return fn(...a); });
  h('lista', (forcar) => {
    // voltar para a janela pede de novo: o que foi visto há pouco não é perguntado outra vez
    if (!indo && (forcar || Date.now() - visto > 20_000)) { visto = Date.now(); indo = p.conferirTodos({ forcar: !!forcar, quieto: !forcar }).finally(() => { indo = null; }); }
    return p.lista();
  });
  h('rodar', (id, acao) => p.rodar(String(id), String(acao)));
  h('parar', (id) => p.parar(String(id)));
  h('site', (id) => { const x = id === 'node' ? 'https://nodejs.org' : POR_ID.get(String(id))?.site; if (x) void shell.openExternal(x); });
  app.on('will-quit', () => p.fechar());
  /** Caminho do GitHub CLI quando ele está logado (para clonar repositório fechado). */
  return { gh: async () => { const f = acharPrograma('gh'); return f && (await rodar(f, ['auth', 'status', '--hostname', 'github.com'], 15000)).cod === 0 ? f : null; } };
}

module.exports = { criarPreparo, temLogin, versaoDe, antes, setup };
