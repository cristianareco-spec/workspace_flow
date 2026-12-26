// Primeira abertura (0.41): acha os programas deste computador, instala e abre a conta de cada um.
//
// - A lista e os comandos ficam em electron/programas.cjs. A tela manda só o nome do programa.
// - Instalar e entrar acontecem num terminal do próprio trama, à vista: a pessoa lê, digita e pode fechar.
// - Cada resposta chega assim que o programa responde: quem é rápido aparece antes, ninguém espera o mais lento.
// - O trama não lê senha nem chave. Pergunta ao programa se ele está logado e guarda só "sim" ou "não".
// - Atualizar é sempre um clique da pessoa, um agente de cada vez, e nunca o que está trabalhando. Quem sabe se existe
//   versão nova é electron/versoes.cjs.
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { LISTA, POR_ID, comoInstalar } = require('./programas.cjs');
const { ambiente, canalDe, comandoDe, criarVersoes, desviar, maisNova, novaPara } = require('./versoes.cjs');

const versaoDe = (t) => /\d+\.\d+(?:\.\d+)?/.exec(String(t))?.[0] ?? '';
const antes = (v, min) => { const n = v.split('.').map(Number); return !!v && (n[0] < min[0] || (n[0] === min[0] && (n[1] ?? 0) < min[1])); };

/**
 * `achar(bin, forcar)` devolve o caminho do programa; `rodar(file, args, ms)` roda e devolve { cod, out };
 * `abrir(id, o)` abre um terminal do trama (electron/terminal.cjs); `arquivo(id)` diz se existe login guardado no
 * jeito antigo, que só o programa abre. `canal(id, arquivo)` diz por onde o agente veio e `versoes`, o que a fonte dele
 * contou; `ocupado(id)` diz onde ele está trabalhando agora, ou null. `trava`: quando uma atualização que não acaba conta
 * como falha (npm e Homebrew passam de dez minutos numa internet lenta).
 */
function criarPreparo({ plat = process.platform, casa, achar, rodar, abrir, esquecer = () => {}, arquivo = () => false, lancar = (f, a) => [f, a], aoMudar = () => {}, vigia = 3000, desiste = 10 * 60_000, trava = 20 * 60_000, canal = () => null, versoes = null, ocupado = () => null }) {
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
  const trocando = (id) => abertos.get(id)?.acao === 'atualizar';
  /** Onde o agente está em uso agora: trabalhando, ou com a pessoa entrando na conta dele. */
  const emUso = (id) => (abertos.has(id) && !trocando(id) ? { onde: 'conta', n: 1 } : ocupado(id) ?? undefined);
  /** A versão nova deste agente, se a fonte dele já contou uma, e o que impede de atualizar agora. */
  const novidade = (id, f, versao) => { const c = versoes && versao ? canal(id, f) : null, nova = c ? novaPara(c, versoes.sabida(c), versao) : undefined; return { nova, ocupado: nova ? emUso(id) : undefined }; };
  const semNova = { nova: undefined, ocupado: undefined };

  /** Confere um programa. `quieto` não volta a dizer "Procurando": quem já apareceu na tela não pisca. */
  async function conferir(id, { forcar = false, quieto = true } = {}) {
    const p = POR_ID.get(id), n = ++seq; vez.set(id, n);
    // no meio da troca o programa some por um instante: quem conta como ficou é o fim da atualização
    const vale = () => vez.get(id) === n && !trocando(id);
    if (trocando(id)) return m.get(id);
    if (!quieto) por(id, { estado: 'procurando' });
    const f = achar(p.bin, forcar);
    if (!f) { if (vale()) por(id, { estado: 'falta', versao: undefined, precisa: antesDe(id), ...semNova }); return m.get(id); }
    const r = (args, ms = 15000) => rodar(f, args, ms).catch(() => ({ cod: -1, out: '' }));
    const v = await r(['--version'], 10000), versao = versaoDe(v.out);
    // o arquivo existe e não roda (instalação pela metade, atalho quebrado): instalar de novo resolve
    if (v.cod !== 0 && !versao) { if (vale()) por(id, { estado: 'falta', versao: undefined, precisa: antesDe(id), ...semNova }); return m.get(id); }
    if (p.minimo && antes(versao, p.minimo)) { if (vale()) por(id, { estado: 'velho', versao, precisa: antesDe(id) }); return m.get(id); }
    let estado = p.conta ? await p.conta(r, { arquivo }) : 'pronto';
    if (estado === 'entrar-antigo') { antigo.add(id); estado = 'entrar'; } else antigo.delete(id);
    if (vale()) por(id, { estado, versao: versao || undefined, precisa: undefined, ...novidade(id, f, versao) });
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
  /** Roda o comando fixo no sistema, com ele escrito em cima: a pessoa vê o que está sendo feito. */
  const noSistema = (l) => (win ? ['powershell.exe', ['-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', `Write-Host '> ${l.replace(/'/g, "''")}' -ForegroundColor DarkGray; ${l}`]]
    : [fs.existsSync('/bin/bash') ? '/bin/bash' : '/bin/sh', ['-c', `printf '\\033[2m$ %s\\033[0m\\n' '${l.replace(/'/g, "'\\''")}'; ${/\|/.test(l) && fs.existsSync('/bin/bash') ? 'set -o pipefail; ' : ''}${l}`]]);
  /** Instala, atualiza ou abre a conta, num terminal do trama. Devolve onde ele está. */
  function rodarNaTela(id, acao, aoFim = () => {}) {
    const p = POR_ID.get(id); if (!p || !['instalar', 'entrar', 'atualizar'].includes(acao)) throw new Error('Pedido inválido.');
    if (abertos.has(id)) return m.get(id);
    let file, args, nome;
    if (acao === 'instalar') {
      const c = comoInstalar(id, plat, tem);
      if (!c.linha) throw new Error(c.precisa === 'node' ? 'Este agente precisa do Node.js. Instale em nodejs.org, feche e abra o trama, e tente de novo.' : 'Neste computador, instale pela página oficial.');
      nome = c.linha; [file, args] = noSistema(c.linha);
    } else if (acao === 'atualizar') {
      const f = achar(p.bin), c = f && canal(id, f); if (!c) throw new Error('Não achei por onde atualizar este agente. Use a página oficial.');
      const cmd = comandoDe(c, plat); nome = cmd.linha ?? [p.bin, ...cmd.args].join(' '); [file, args] = cmd.linha ? noSistema(cmd.linha) : lancar(f, cmd.args);
    } else {
      if (!p.entrar) throw new Error('Este programa não usa conta.');
      const f = achar(p.bin); if (!f) throw new Error('Instale antes de entrar na conta.');
      const a = antigo.has(id) && p.entrarAntigo ? p.entrarAntigo : p.entrar;
      nome = [p.bin, ...a].join(' '); [file, args] = lancar(f, a);
    }
    if (ultimo.has(id)) esquecer(ultimo.get(id));
    ultimo.set(id, `preparo-${id}-${++seq}`);
    const x = { acao, fim: Date.now() + (acao === 'atualizar' ? trava : desiste), daqui: m.get(id).versao, aoFim }; abertos.set(id, x);
    const acabou = (saiu) => {
      if (abertos.get(id) !== x) { if (x.parado) x.aoFim(); return; }
      clearInterval(x.timer); abertos.delete(id);
      if (acao === 'atualizar') {
        // só está em dia quem responde com a versão nova. O comando dizer que deu certo não basta
        void lerVersao(id).then(async (agora) => {
          if (!agora) await conferir(id); // não respondeu: antes de dizer que falhou, saber se o programa ainda abre
          if (!abertos.has(id)) por(id, { rodando: maisNova(agora, x.daqui) ? undefined : { acao, terminal: terminalDe(id), saiu: saiu || 1 } });
          aoFim(); if (agora) void conferir(id);
        });
        return;
      }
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
      if (Date.now() > x.fim) { clearInterval(x.timer); if (acao === 'atualizar') try { x.t.kill(); } catch { /* já fechou */ } return; } // travou: conta como falha, e a fila anda
      if (acao !== 'entrar' || x.vendo) return;
      x.vendo = true;
      void conferir(id).then((y) => { x.vendo = false; if (y.estado === 'pronto' && abertos.get(id) === x) { try { x.t.kill(); } catch { /* já fechou */ } } });
    }, vigia);
    return por(id, { rodando: { acao, terminal: terminalDe(id) } });
  }
  /** A pessoa fechou o terminal: para o que estava rodando e volta ao estado de antes. Quem só esperava sai da fila. */
  function parar(id) {
    const x = abertos.get(id), i = fila.indexOf(id); if (i >= 0) { fila.splice(i, 1); por(id, { fila: undefined }); }
    if (!x) { if (m.get(id)?.rodando) por(id, { rodando: undefined }); return; }
    // o próximo da fila só começa quando este fechar de verdade: duas instalações juntas brigam pelos mesmos arquivos
    clearInterval(x.timer); abertos.delete(id); x.parado = true; setTimeout(x.aoFim, 12_000).unref?.(); try { x.t.kill(); } catch { x.aoFim(); }
    por(id, { rodando: undefined }); void conferir(id);
  }

  /* ---------- versão nova ---------- */
  /** Só a versão: rápido, e sem perguntar da conta. '' se o programa não respondeu. */
  async function lerVersao(id) {
    const f = achar(POR_ID.get(id).bin), n = trocas.get(id); if (!f) return '';
    const versao = versaoDe((await rodar(f, ['--version'], 10000).catch(() => ({ out: '' }))).out);
    // a troca dele começou enquanto o programa respondia: a resposta já nasceu velha
    if (versao && n === trocas.get(id)) por(id, { versao, ...novidade(id, f, versao) });
    return versao;
  }
  const trocas = new Map(); let procurando = null, procurado = '';
  /** Pergunta às fontes, no máximo uma vez por dia, e só pelos agentes que existem aqui. Uma busca de cada vez. */
  function procurar() {
    if (!versoes || procurado === versoes.hoje()) return Promise.resolve(lista());
    return (procurando ??= (async () => {
      const dia = versoes.hoje(), meus = [];
      // um respiro entre as buscas: no Windows, procurar quem não está instalado segura a janela por um instante
      for (const p of LISTA) if (p.emDia) { await new Promise((r) => setTimeout(r, 15)); const f = achar(p.bin), c = f && canal(p.id, f); if (c) meus.push([p.id, c]); }
      await Promise.all(meus.map(([, c]) => versoes.perguntar(c)));
      for (const [id, c] of meus) if (versoes.sabida(c) && !abertos.has(id) && !fila.includes(id)) await lerVersao(id);
      if (versoes.ligado()) procurado = dia;
      return lista();
    })().finally(() => { procurando = null; }));
  }
  /** Começou ou terminou uma tarefa: a linha de quem tem versão nova diz se dá para atualizar agora. */
  const rondar = () => { for (const p of m.values()) if (p.nova && !p.fila && !trocando(p.id)) por(p.id, { ocupado: emUso(p.id) }); };

  const fila = []; let andando = false;
  /** A pessoa pediu para atualizar. Quem está trabalhando não entra, e a linha dele diz onde. Os outros vão um a um. */
  function atualizar(ids) {
    for (const id of ids) {
      if (!m.get(id)?.nova || trocando(id) || fila.includes(id)) continue;
      const o = emUso(id); if (!o) fila.push(id);
      por(id, o ? { ocupado: o } : { fila: true, ocupado: undefined, rodando: undefined });
    }
    void andar(); return lista();
  }
  async function andar() {
    if (andando) return; andando = true;
    try {
      while (fila.length) {
        const id = fila[0];
        // enquanto esperava, ele pode ter se atualizado sozinho, começado a trabalhar ou saído da fila
        await lerVersao(id); if (fila[0] !== id) continue;
        fila.shift(); const { nova } = m.get(id), o = nova && emUso(id); por(id, { fila: undefined, ocupado: o || undefined });
        if (!nova || o) continue;
        trocas.set(id, ++seq); vez.set(id, seq);
        await new Promise((r) => { try { rodarNaTela(id, 'atualizar', r); } catch { por(id, { rodando: { acao: 'atualizar', terminal: '', saiu: 1 } }); r(); } });
      }
    } finally { andando = false; }
  }

  const fechar = () => { fila.length = 0; for (const x of abertos.values()) { clearInterval(x.timer); try { x.t.kill(); } catch { /* */ } } abertos.clear(); };
  return {
    lista, conferir, conferirTodos, parar, fechar, procurar, atualizar, rondar,
    rodar: (id, acao) => { if (acao !== 'atualizar') return rodarNaTela(id, acao); atualizar([id]); return m.get(id); },
    /** Quem está no meio da troca agora: fechar o app deixaria a instalação pela metade. */
    atualizando: () => [...abertos.keys()].filter(trocando),
  };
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

/** Liga à janela do trama. `frota`, `terminal` e `conversas` sabem quais agentes estão em uso agora. */
function setup({ getMain, DATA, terminal, frota, conversas }) {
  const { app, ipcMain, net, shell } = require('electron');
  const { acharPrograma, envComPath, esquecerFaltas, lancar, paraTerminal } = require('./caminhos.cjs');
  const { fetchRede } = require('./rede.cjs');
  const HOME = require('node:os').homedir();
  const rodar = (file, args, ms) => new Promise((res) => {
    const [cmd, a, o] = lancar(file, args);
    // sem isto alguns programas abrem o navegador ou tentam se atualizar só porque alguém perguntou a versão
    const env = { ...envComPath(), NO_OPEN_BROWSER: '1', NO_COLOR: '1', DISABLE_AUTOUPDATER: '1', AGY_CLI_DISABLE_AUTO_UPDATE: 'true' };
    const p = execFile(cmd, a, { cwd: HOME, timeout: ms, windowsHide: true, maxBuffer: 1 << 20, ...o, env }, (err, out, se) => res({ cod: err ? (typeof err.code === 'number' ? err.code : -1) : 0, out: `${out}\n${se}` }));
    p.stdin?.end();
  });
  // Em desenvolvimento nada vai à internet sem alguém pedir: TRAMA_FONTES=oficiais lê as fontes de verdade, e os testes
  // apontam para um servidor neste computador. No app instalado a variável não vale nada.
  const fontes = app.isPackaged ? 'oficiais' : process.env.TRAMA_FONTES || '', aqui = /^http:\/\/127\.0\.0\.1:\d+$/.test(fontes), ARQ = path.join(DATA, 'versoes.json');
  const versoes = aqui || fontes === 'oficiais' ? criarVersoes({ ler: () => fs.readFileSync(ARQ, 'utf8'), gravar: (x) => fs.writeFileSync(ARQ, JSON.stringify(x)), buscar: aqui ? desviar(fontes, fetchRede) : fetchRede, ligado: () => aqui || net.isOnline() }) : null;
  const ocupado = (id) => {
    const t = frota.usando(id), n = terminal.usando(POR_ID.get(id).bin), c = conversas.usando(id);
    return t.length ? { onde: 'frota', nome: t[0], n: t.length } : n ? { onde: 'terminal', n } : c ? { onde: 'conversa', n: c } : null;
  };
  const p = criarPreparo({
    versoes, ocupado, canal: (id, f) => canalDe(id, f, ambiente({ casa: HOME, env: envComPath(), tem: (b) => !!acharPrograma(b) })),
    casa: HOME, rodar, lancar: paraTerminal, arquivo: (id) => temLogin(id, HOME), esquecer: terminal.esquecer,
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
  h('novidades', () => p.procurar());
  h('atualizar', (ids) => p.atualizar((Array.isArray(ids) ? ids : []).slice(0, LISTA.length).map(String)));
  h('parar', (id) => p.parar(String(id)));
  h('site', (id) => { const x = id === 'node' ? 'https://nodejs.org' : POR_ID.get(String(id))?.site; if (x) void shell.openExternal(x); });
  setInterval(p.rondar, 3000).unref?.();
  app.on('will-quit', () => p.fechar());
  return {
    /** Tem algum agente no meio da troca. E este, pelo nome ou pelo programa: abrir agora daria errado. */
    atualizando: () => p.atualizando().length > 0, trocando: (x) => p.atualizando().some((id) => id === x || POR_ID.get(id).bin === x),
    /** Caminho do GitHub CLI quando ele está logado (para clonar repositório fechado). */
    gh: async () => { const f = acharPrograma('gh'); return f && (await rodar(f, ['auth', 'status', '--hostname', 'github.com'], 15000)).cod === 0 ? f : null; },
  };
}

module.exports = { criarPreparo, temLogin, versaoDe, antes, setup };
