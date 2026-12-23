/**
 * Primeira abertura (0.41): achar, instalar e abrir a conta de cada programa (electron/preparo.cjs).
 * Programas de mentira numa pasta só deles, rodados de verdade. Nada é instalado neste computador.
 *   node tests/preparo-0.41.cjs
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile, spawn } = require('node:child_process');
const { criarPreparo, temLogin, versaoDe, antes } = require('../electron/preparo.cjs');
const { comoInstalar, LISTA, POR_ID } = require('../electron/programas.cjs');

const erros = [];
const ok = (nome, c) => { if (!c) erros.push(nome); };
const espera = async (f, ms = 6000) => { const ate = Date.now() + ms; while (Date.now() < ate) { const r = f(); if (r) return r; await new Promise((x) => setTimeout(x, 15)); } return null; };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-preparo-')), bin = path.join(base, 'bin');
fs.mkdirSync(bin);
/** Um programa de mentira: um script que responde a cada pergunta. */
const por = (nome, corpo) => { const f = path.join(bin, nome); fs.writeFileSync(f, `#!/bin/sh\n${corpo}\n`); fs.chmodSync(f, 0o755); };
const tirar = (nome) => fs.rmSync(path.join(bin, nome), { force: true });

function montar(extra = {}) {
  const avisos = [], abertos = [], esquecidos = [];
  const env = { ...process.env, PATH: `${bin}:/usr/bin:/bin`, BASE: base };
  const p = criarPreparo({
    plat: 'linux', casa: base, vigia: 40,
    achar: (b) => { const f = path.join(bin, b); try { return fs.statSync(f).isFile() ? f : null; } catch { return null; } },
    rodar: (f, a, ms) => new Promise((r) => { const c = execFile(f, a, { timeout: ms, env }, (e, o, s) => r({ cod: e ? (typeof e.code === 'number' ? e.code : -1) : 0, out: `${o}\n${s}` })); c.stdin.end(); }),
    abrir: (id, o) => {
      const c = spawn(o.file, o.args, { cwd: o.cwd, env, detached: true }); let out = '';
      c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; });
      const x = { id, ...o, sai: () => out, vivo: true }; abertos.push(x);
      c.on('exit', (cod, sinal) => { x.vivo = false; o.aoSair(sinal ? 129 : cod); });
      return { kill: () => { try { process.kill(-c.pid, 'SIGKILL'); } catch { /* já saiu */ } }, write: (d) => c.stdin.write(d) };
    },
    esquecer: (id) => esquecidos.push(id), aoMudar: (x) => avisos.push(x), ...extra,
  });
  const de = (id) => p.lista().find((x) => x.id === id);
  return { p, de, avisos, abertos, esquecidos };
}

(async () => {
  // ---- a versão vem limpa, sem o resto da frase
  ok('versão: git', versaoDe('git version 2.43.0') === '2.43.0');
  ok('versão: claude', versaoDe('2.1.355 (Claude Code)') === '2.1.355');
  ok('versão: sem número', versaoDe('sei lá') === '');
  ok('mínimo: 2.37 é antigo', antes('2.37.9', [2, 38]) && antes('1.99', [2, 38]));
  ok('mínimo: 2.38 e 3.0 servem', !antes('2.38.0', [2, 38]) && !antes('3.0', [2, 38]) && !antes('2.100.1', [2, 38]));

  // ---- cada programa numa situação
  por('git', 'echo "git version 2.43.0"');
  por('gh', 'case "$1" in --version) echo "gh version 2.60.1";; auth) echo "not logged" >&2; exit 1;; esac');
  por('claude', 'case "$1 $2" in "--version ") echo "2.1.355 (Claude Code)";; "auth status") echo "{ \\"loggedIn\\": true, \\"email\\": \\"pessoa@exemplo.com\\" }";; esac');
  por('codex', 'case "$1 $2" in "--version ") echo "codex-cli 0.150.0";; "login status") echo "Not logged in" >&2; exit 1;; esac');
  por('cursor-agent', 'case "$1" in --version) echo "2026.12.15-abc";; status) echo "Not logged in";; esac');
  por('opencode', 'case "$1 $2" in "--version ") echo "2.6.7";; "auth list") echo "$@" >> "$BASE/opencode.txt"; echo "github-copilot oauth";; esac');
  por('agy', 'case "$1" in --version) echo "1.6.2";; models) echo "Please sign in to view models"; exit 0;; esac');
  por('copilot', 'echo "1.0.129"');
  let t = montar(); await t.p.conferirTodos();
  const est = Object.fromEntries(t.p.lista().map((x) => [x.id, x.estado]));
  ok(`estados: ${JSON.stringify(est)}`, JSON.stringify(est) === JSON.stringify({ git: 'pronto', gh: 'entrar', claude: 'pronto', codex: 'entrar', cursor: 'entrar', opencode: 'pronto', antigravity: 'entrar', copilot: 'instalado', aider: 'falta', gemini: 'falta' }));
  ok('versão na lista', t.de('claude').versao === '2.1.355' && t.de('codex').versao === '0.150.0');
  ok('nenhum dado da conta chega à tela', !JSON.stringify([t.p.lista(), t.avisos]).includes('exemplo.com'));
  ok('opencode: não deixa serviço ligado', fs.readFileSync(path.join(base, 'opencode.txt'), 'utf8').includes('--standalone'));
  ok('gemini sem Node: diz o que precisa antes', t.de('gemini').precisa === 'node');
  ok('aider: dá para instalar', t.de('aider').precisa === undefined);
  ok('a ordem da lista é a da tabela', t.p.lista().map((x) => x.id).join() === LISTA.map((x) => x.id).join());

  // ---- programa que não roda conta como falta (instalação pela metade)
  por('copilot', 'exit 127'); await t.p.conferir('copilot');
  ok('programa quebrado vira falta', t.de('copilot').estado === 'falta' && !t.de('copilot').versao);
  por('copilot', 'echo "1.0.129"'); await t.p.conferir('copilot');

  // ---- Git antigo
  por('git', 'echo "git version 2.30.2"'); await t.p.conferir('git');
  ok('git antigo', t.de('git').estado === 'velho' && t.de('git').versao === '2.30.2');
  por('git', 'echo "git version 2.43.0"'); await t.p.conferir('git');

  // ---- quem responde rápido aparece antes do lento; a resposta atrasada não vale
  por('codex', 'case "$1" in --version) echo "0.150.0";; login) sleep 0.6; exit 0;; esac');
  t = montar(); const todos = t.p.conferirTodos();
  await espera(() => t.de('claude').estado === 'pronto', 3000);
  ok('o rápido não espera o lento', t.de('codex').estado === 'procurando' && t.de('claude').estado === 'pronto');
  await todos; ok('o lento chega depois', t.de('codex').estado === 'pronto');
  const lenta = t.p.conferir('codex'); await dorme(120);
  por('codex', 'case "$1" in --version) echo "0.150.0";; login) echo "Not logged in"; exit 1;; esac');
  await t.p.conferir('codex'); ok('a resposta nova vale', t.de('codex').estado === 'entrar');
  await lenta; ok('a resposta atrasada não passa por cima da nova', t.de('codex').estado === 'entrar');
  // sem novidade, a tela não é avisada
  const n = t.avisos.length; await t.p.conferir('codex'); ok('sem mudança, sem aviso', t.avisos.length === n);

  // ---- entrar na conta: o programa fica aberto esperando o navegador e o trama percebe sozinho
  por('codex', 'case "$1 $2" in "--version ") echo "0.150.0";; "login status") [ -f "$BASE/conta" ] && echo "Logged in using ChatGPT" || { echo "Not logged in"; exit 1; };; "login ") echo "abra o navegador"; sleep 30;; esac');
  let r = t.p.rodar('codex', 'entrar');
  ok('entrar: a tela recebe o terminal', r.rodando?.acao === 'entrar' && r.rodando.terminal === t.abertos.at(-1).id && r.rodando.saiu === undefined);
  ok('entrar: roda o programa, sem shell no meio', t.abertos.at(-1).file === path.join(bin, 'codex') && t.abertos.at(-1).args.join() === 'login');
  ok('entrar duas vezes não abre dois', t.p.rodar('codex', 'entrar').rodando.terminal === r.rodando.terminal && t.abertos.length === 1);
  await dorme(200); ok('entrar: continua esperando', !!t.de('codex').rodando && t.abertos.at(-1).vivo);
  fs.writeFileSync(path.join(base, 'conta'), '1');
  ok('entrar: vira pronto sozinho', await espera(() => t.de('codex').estado === 'pronto' && !t.de('codex').rodando));
  ok('entrar: o terminal fecha', await espera(() => !t.abertos.at(-1).vivo));
  fs.rmSync(path.join(base, 'conta')); await t.p.conferir('codex');

  // ---- desistir no meio: volta ao que era, sem erro na tela
  r = t.p.rodar('codex', 'entrar'); await dorme(60); t.p.parar('codex');
  ok('desistir: some da tela', !t.de('codex').rodando);
  ok('desistir: o programa é fechado', await espera(() => !t.abertos.at(-1).vivo));
  await dorme(120); ok('desistir: não vira erro', !t.de('codex').rodando && t.de('codex').estado === 'entrar');
  ok('terminal novo a cada vez, o velho é esquecido', t.esquecidos.length === 1 && new Set(t.abertos.map((x) => x.id)).size === 2);

  // ---- o login falhou: o motivo fica na tela até a pessoa fechar
  por('codex', 'case "$1 $2" in "--version ") echo "0.150.0";; "login status") echo "Not logged in"; exit 1;; "login ") echo "sem internet"; exit 7;; esac');
  t.p.rodar('codex', 'entrar');
  ok('login falhou: fica o motivo', await espera(() => t.de('codex').rodando?.saiu === 7) && t.abertos.at(-1).sai().includes('sem internet'));
  t.p.parar('codex'); ok('login falhou: fechar limpa', !t.de('codex').rodando);

  // ---- instalar: o comando aparece, roda e a lista muda
  const inst = POR_ID.get('aider').instalar, antesU = inst.unix;
  inst.unix = `printf '#!/bin/sh\\necho "aider 0.90.1"\\n' > "$BASE/bin/aider"; chmod +x "$BASE/bin/aider"; echo "it's done"`;
  t.p.rodar('aider', 'instalar');
  ok('instalar: vira instalado', await espera(() => t.de('aider').estado === 'instalado' && !t.de('aider').rodando));
  ok('instalar: a pessoa vê o comando', t.abertos.at(-1).sai().includes("it's done\"") && t.abertos.at(-1).sai().includes('$ printf'));
  // download que falha no meio de "curl | bash": sem o pipefail, o erro passaria por sucesso
  tirar('aider'); inst.unix = 'false | cat'; await t.p.conferir('aider'); t.p.rodar('aider', 'instalar');
  ok('instalar: falha no meio do comando aparece', await espera(() => t.de('aider').rodando?.saiu === 1));
  inst.unix = 'true'; t.p.parar('aider'); t.p.rodar('aider', 'instalar');
  ok('instalar: terminou bem e o programa não apareceu, também é erro', await espera(() => t.de('aider').rodando?.saiu === 1));
  inst.unix = antesU; t.p.parar('aider');
  // atualizar um Git antigo: falha no meio do comando, ou termina bem e a versão continua velha
  const git = POR_ID.get('git').instalar, antesG = git.linux;
  por('git', 'echo "git version 2.30.2"'); await t.p.conferir('git'); git.linux = () => 'false | cat';
  t.p.rodar('git', 'instalar'); ok('atualizar: o erro não passa por sucesso', await espera(() => t.de('git').rodando?.saiu === 1));
  t.p.parar('git'); git.linux = () => 'echo "já é a mais nova"'; t.p.rodar('git', 'instalar');
  ok('atualizar: continuou velho, a pessoa fica sabendo', await espera(() => t.de('git').rodando?.saiu === 1 && t.de('git').estado === 'velho'));
  t.p.parar('git'); git.linux = antesG; por('git', 'echo "git version 2.43.0"'); await t.p.conferir('git');
  // quem não sabe dizer se está logado: o login terminou bem, então não é erro
  por('copilot', 'case "$1" in --version) echo "1.0.129";; login) echo "ok";; esac'); await t.p.conferir('copilot'); t.p.rodar('copilot', 'entrar');
  ok('login sem como conferir: terminou bem, some da tela', await espera(() => t.de('copilot').estado === 'instalado' && !t.de('copilot').rodando));

  // ---- pedidos que não existem
  const recusa = (f) => { try { f(); return false; } catch { return true; } };
  ok('recusa programa desconhecido', recusa(() => t.p.rodar('rm', 'instalar')) && recusa(() => t.p.rodar('codex', 'apagar')) && recusa(() => t.p.rodar('__proto__', 'entrar')));
  ok('recusa entrar sem instalar', recusa(() => t.p.rodar('aider', 'entrar')) && recusa(() => t.p.rodar('gemini', 'entrar')));
  ok('recusa instalar o que precisa de Node', recusa(() => t.p.rodar('gemini', 'instalar')));

  // ---- fechar o app: nada fica rodando
  por('codex', 'case "$1 $2" in "--version ") echo "0.150.0";; "login status") exit 1;; "login ") sleep 30;; esac');
  t.p.rodar('codex', 'entrar'); await dorme(50); t.p.fechar();
  ok('fechar o app fecha os terminais', await espera(() => t.abertos.every((x) => !x.vivo)));

  // ---- login guardado do jeito antigo
  const casa = path.join(base, 'casa'); fs.mkdirSync(path.join(casa, '.codex'), { recursive: true });
  ok('sem login guardado', !temLogin('codex', casa, {}) && !temLogin('claude', casa, {}) && !temLogin('gemini', casa, {}));
  fs.writeFileSync(path.join(casa, '.codex', 'auth.json'), '{}'); ok('codex: achou', temLogin('codex', casa, {}));
  fs.writeFileSync(path.join(casa, '.claude.json'), JSON.stringify({ oauthAccount: { emailAddress: 'x' } })); ok('claude: conta do Mac', temLogin('claude', casa, {}) === true);

  // ---- o comando certo em cada sistema
  const nada = () => false, tudo = () => true;
  ok('Windows: agentes pelo PowerShell oficial', ['claude', 'codex', 'cursor', 'antigravity', 'aider'].every((id) => /^irm '?https:\/\//.test(comoInstalar(id, 'win32', nada).linha)));
  ok('Windows sem winget: página oficial', comoInstalar('git', 'win32', nada).precisa === 'winget' && /winget install --id Git\.Git/.test(comoInstalar('git', 'win32', tudo).linha));
  ok('Mac: git da Apple, gh pelo brew', comoInstalar('git', 'darwin', nada).linha === 'xcode-select --install' && comoInstalar('gh', 'darwin', nada).precisa === 'brew');
  ok('Linux: gerenciador que existir', /^sudo dnf/.test(comoInstalar('git', 'linux', (b) => b === 'dnf').linha) && !comoInstalar('git', 'linux', nada).linha);
  ok('todo endereço é https', LISTA.every((x) => /^https:\/\//.test(x.site) && !/http:\/\//.test(JSON.stringify(x.instalar))));

  fs.rmSync(base, { recursive: true, force: true });
  console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
