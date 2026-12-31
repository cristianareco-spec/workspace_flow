// Terminais de verdade dentro dos cards do quadro (modo desenvolvedor).
//
// Cada card de terminal abre um pseudo-terminal (pty) neste computador: o mesmo PowerShell, bash ou
// zsh que a pessoa usa, já na pasta do projeto. Os atalhos "Claude", "Codex", "Gemini" e "Cursor"
// abrem o programa oficial de cada IA, que já está logado com a conta da pessoa.
//
// Segurança:
// - Só a janela principal do trama fala com os terminais (checagem do remetente em cada chamada).
// - Nada começa sozinho: o terminal só abre quando a pessoa clica em Iniciar no card. A IA do
//   chat pode desenhar um card de terminal, mas não consegue iniciá-lo nem digitar nele.
// - O comando inicial vem de uma lista fixa (atalhos); o resto é a pessoa digitando.
// - O que roda programas do projeto pergunta uma vez por pasta, numa janela que a tela não alcança (0.47.1).
// - O histórico de cada terminal fica só neste computador, na pasta de dados do trama
//   (terminais/*.log), e o card tem o botão Apagar histórico.
const fs = require('./disco.cjs');
const os = require('node:os');
const path = require('node:path');
const { acharPrograma, encerrarTerminais, envComPath, fecharTerminal } = require('./caminhos.cjs');
const { teclado } = require('./digitado.cjs');
const { deRede, REDE } = require('./projeto.cjs');
const { ipcMain, app } = require('electron');

const WIN = process.platform === 'win32';
const MAX_BUF = 400_000;
const MAX_SESSIONS = 16;

let pty = null;
function loadPty() {
  if (pty) return pty;
  try { pty = require('@lydell/node-pty'); } catch (err) { throw new Error('O terminal não pôde ser carregado neste computador: ' + String(err?.message || err)); }
  return pty;
}

/** Mesmo achador das IAs (PATH real do computador + pastas dos instaladores). */
const which = (bin) => acharPrograma(bin);

/** Atalhos: o que o card digita ao abrir. Nunca vem texto livre do quadro aqui. */
const PRESETS = {
  shell: { name: 'Terminal', cmd: null, bin: null },
  claude: { name: 'Claude Code', cmd: 'claude', bin: 'claude' },
  codex: { name: 'Codex (ChatGPT)', cmd: 'codex', bin: 'codex' },
  gemini: { name: 'Gemini CLI', cmd: 'gemini', bin: 'gemini' },
  cursor: { name: 'Cursor Agent', cmd: 'cursor-agent', bin: 'cursor-agent' },
  antigravity: { name: 'Antigravity (agy)', cmd: 'agy', bin: 'agy' },
  opencode: { name: 'opencode', cmd: 'opencode', bin: 'opencode' },
  copilot: { name: 'Copilot CLI', cmd: 'copilot', bin: 'copilot' },
  aider: { name: 'Aider', cmd: 'aider', bin: 'aider' },
  npm: { name: 'npm run dev', cmd: 'npm run dev', bin: 'npm' },
  gh: { name: 'GitHub CLI (login)', cmd: 'gh auth login', bin: 'gh' },
  // n8n no próprio computador (instalado pela pessoa via npm; o trama não embute o n8n).
  // Traz para este computador uma sessão do Claude Code que está rodando na nuvem (a pessoa escolhe qual na lista).
  teleport: { name: 'Claude Code: trazer sessão da nuvem', cmd: 'claude --teleport', bin: 'claude' },
  n8n: { name: 'n8n neste computador', cmd: 'npx n8n', bin: 'npx' },
  // comando descoberto na pasta (electron/rodar.cjs): npm run dev, python manage.py runserver…
  rodar: { name: 'Rodar o projeto', cmd: null, bin: null },
};

/** Atalhos que rodam o que está escrito no projeto (os scripts dele, as bibliotecas dele). Os agentes fazem a pergunta deles. */
const PROGRAMA_DELE = new Set(['rodar', 'npm', 'n8n']);
/** Só chaves próprias da tabela (nada de constructor, __proto__, toString…): o quadro pode vir de fora. */
const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
/** Agentes cuja sessão dá para retomar (0.29). */
const RETOMA_AGENTE = { claude: 1, codex: 1, gemini: 1, cursor: 1, antigravity: 1 };
/** Como cada programa recebe o modelo escolhido no card (0.29). */
const FLAG_MODELO = { claude: '--model', codex: '-m', gemini: '-m', cursor: '--model', antigravity: '--model' };
const MODELO_OK = /^[A-Za-z0-9][A-Za-z0-9._:/@-]{0,63}$/;
/** Esforço (o mesmo catálogo do Orca): como cada programa recebe. */
const ESFORCO = { claude: { flag: (v) => `--effort ${v}`, ok: ['low', 'medium', 'high', 'xhigh', 'max'] }, codex: { flag: (v) => `-c model_reasoning_effort=${v}`, ok: ['minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra'] }, antigravity: { flag: (v) => `--effort ${v}`, ok: ['low', 'medium', 'high'] } };
/**
 * Linha do agente: o atalho fixo, ou "retomar sessão" (id validado em electron/sessoes.cjs), mais o modelo.
 * Texto livre do quadro nunca chega aqui: id e modelo passam por expressões estritas.
 */
function linhaAgente(preset, opts) {
  const sessoes = require('./sessoes.cjs');
  let cmd = own(PRESETS, preset) ? PRESETS[preset].cmd : null;
  if (opts.retomar && typeof opts.retomar === 'object') {
    if (opts.retomar.agente !== preset || !own(RETOMA_AGENTE, preset)) throw new Error('Sessão inválida para retomar.');
    const c = sessoes.comando(String(opts.retomar.agente || ''), String(opts.retomar.id || ''));
    if (!c) throw new Error('Sessão inválida para retomar.');
    cmd = c;
  }
  // Windows: o PowerShell daria preferência a um .ps1 (barrado pela política de scripts) ou não acharia o programa.
  // Digita o caminho que o trama achou, com o operador de chamada.
  const bin = own(PRESETS, preset) ? PRESETS[preset].bin : null;
  if (WIN && cmd && bin && (cmd === bin || cmd.startsWith(bin + ' '))) {
    const f = which(bin);
    // aspas simples: o PowerShell não expande $ nem acento grave dentro delas (só '' vira ')
    if (f && /\.(cmd|exe|bat)$/i.test(f)) cmd = `& '${f.replace(/'/g, "''")}'` + cmd.slice(bin.length);
  }
  const m = String(opts.modelo || '');
  // modelo e esforço só valem para o programa que os aceita (o card pode ter trocado de atalho depois)
  if (cmd && m && own(FLAG_MODELO, preset)) {
    if (!MODELO_OK.test(m)) throw new Error('Nome de modelo inválido.');
    cmd += ` ${FLAG_MODELO[preset]} ${m}`;
  }
  const ef = String(opts.esforco || '');
  if (cmd && ef && own(ESFORCO, preset)) {
    const e = ESFORCO[preset];
    if (!e.ok.includes(ef)) throw new Error('Nível de esforço inválido.');
    cmd += ' ' + e.flag(ef);
  }
  return cmd;
}

function shell() {
  if (WIN) return { file: which('pwsh') || 'powershell.exe', args: ['-NoLogo'] };
  return { file: process.env.SHELL || (fs.existsSync('/bin/zsh') ? '/bin/zsh' : '/bin/bash'), args: ['-l'] };
}

/** Mostra o aviso em amarelo antes do comando, na mesma linha digitada (texto entre aspas simples, escapado). */
function linhaComAviso(aviso, cmd, ps) {
  if (!aviso || !cmd) return cmd;
  // defesa extra: sem caracteres de controle nem aspas curvas (o PowerShell trata ‘ ’ como aspas simples)
  aviso = String(aviso).replace(/[\u0000-\u001f\u007f\u2018-\u201b]/g, '').slice(0, 300);
  if (ps) return `Write-Host '${aviso.replace(/'/g, "''")}' -ForegroundColor Yellow; ${cmd}`;
  return `printf '\\033[33m%s\\033[0m\\n' '${aviso.replace(/'/g, "'\\''")}'; ${cmd}`;
}

function setup({ getMain, DATA, copia, mexeu = () => {}, trocando = () => false, liberada = () => false }) {
  const LOGS = path.join(DATA, 'terminais');
  const sessions = new Map(); // id -> { p, buf, preset, cwd, alive, logQ, started }
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  const safeId = (id) => String(id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80) || 'terminal';
  const send = (...a) => { const w = getMain(); if (w && !w.isDestroyed()) w.webContents.send(...a); };

  /** `ja`: o trama está fechando, e uma gravação que fica para depois não acontece. */
  const flushLog = (id, s, ja) => {
    if (!s.logQ) return;
    const chunk = s.logQ, f = path.join(LOGS, safeId(id) + '.log'); s.logQ = '';
    if (ja) try { fs.mkdirSync(LOGS, { recursive: true }); fs.appendFileSync(f, chunk); } catch { /* disco cheio: fica sem o fim */ } else fs.mkdir(LOGS, { recursive: true }, () => fs.appendFile(f, chunk, () => {}));
  };

  ipcMain.handle('term:presets', (e) => {
    trusted(e);
    return Object.entries(PRESETS).map(([id, p]) => ({ id, name: p.name, installed: !p.bin || !!which(p.bin) }));
  });

  /** Pastas em que a pessoa já deixou rodar os comandos do projeto. É outra licença, além da de ler e editar arquivos. */
  const RODA = path.join(DATA, 'pastas-rodar.json'); let podem = new Set();
  try { podem = new Set(JSON.parse(fs.readFileSync(RODA, 'utf8')).filter((x) => typeof x === 'string')); } catch { /* primeira vez */ }
  async function deixaRodar(cwd, comando) {
    const pasta = fs.realpathSync(cwd); if (podem.has(pasta)) return;
    if (umaVez.get(pasta) > Date.now()) { umaVez.delete(pasta); return; }
    const sim = await require('./pergunta-segura.cjs').perguntar({ titulo: 'Rodar os programas deste projeto?', detalhe: 'Eles são de quem fez o projeto e podem mexer no seu computador. Aceite só se você confia nele. A pergunta aparece uma vez para cada pasta.', codigo: `${pasta}\n${comando}`, sim: 'Rodar', nao: 'Não rodar', foco: 'nao', licenca: true, icone: 'terminal', janela: 'Rodar projeto' }, getMain());
    if (!sim) throw new Error('Não rodei nada. Para rodar, clique em Iniciar e aceite.');
    guardar(pasta);
  }
  const guardar = (pasta) => { podem.add(pasta); try { fs.writeFileSync(RODA, JSON.stringify([...podem].slice(-200))); } catch { /* pergunta de novo da próxima vez */ } };
  // A pessoa aceitou rodar na pergunta da IA (electron/agente.cjs), que diz o mesmo e mostra o comando. `so`: ela valeu só para esta vez.
  const umaVez = new Map();
  module.exports.conceder = (root, so) => { try { const pasta = fs.realpathSync(root); if (so) umaVez.set(pasta, Date.now() + 60000); else guardar(pasta); } catch { /* a pasta sumiu */ } };

  const abrindo = new Map(); // o card que clica duas vezes, ou que pergunta de novo enquanto a pessoa lê, espera o mesmo começo
  ipcMain.handle('term:start', (e, id, opts) => {
    trusted(e);
    const key = safeId(id), old = sessions.get(key);
    if (old && old.alive) return { buffer: old.buf, running: true, preset: old.preset, cwd: old.cwd };
    if (!abrindo.has(key)) abrindo.set(key, comecar(key, old, opts && typeof opts === 'object' ? opts : {}).finally(() => abrindo.delete(key)));
    return abrindo.get(key);
  });
  async function comecar(key, old, opts) {
    if ([...sessions.values()].filter((s) => s.alive).length >= MAX_SESSIONS) throw new Error('Muitos terminais abertos. Feche algum antes.');
    // retomar sessão: o programa é o do agente da sessão
    const preset = opts.retomar && own(RETOMA_AGENTE, opts.retomar.agente) ? opts.retomar.agente : own(PRESETS, opts.preset) ? opts.preset : 'shell';
    const linhaIa = linhaAgente(preset, opts);
    if (trocando(PRESETS[preset].bin)) throw new Error(`O ${PRESETS[preset].name} está sendo atualizado agora. Espere terminar e abra de novo.`);
    let cwd = String(opts.cwd || '');
    const daFrota = /^frota:([\w-]{4,40})$/.exec(cwd)?.[1];
    if (daFrota) cwd = copia(daFrota); // terminal da pessoa na cópia de um agente
    // antes de tocar no disco: só perguntar se a pasta existe já fala com o outro computador
    else if (deRede(cwd) && !liberada(cwd)) throw new Error(REDE);
    else if (cwd && !path.isAbsolute(cwd)) throw new Error('Pasta não encontrada.');
    try { if (!cwd || !fs.statSync(cwd).isDirectory()) cwd = os.homedir(); } catch { cwd = os.homedir(); }
    const sh = shell();
    // Rodar o projeto: confere antes se o programa existe neste computador (0.27).
    const rodar = require('./rodar.cjs');
    let usar = opts.usar === 'npm' || opts.usar === 'instalar' ? opts.usar : undefined;
    let aviso = '', porta = 0;
    if (preset === 'rodar') {
      // detecta sem a escolha salva no card, para saber se o gerenciador falta mesmo quando o card já pediu npm (0.29)
      const d0 = rodar.detect(cwd, {});
      if (!d0) throw new Error('Não reconheci como rodar esta pasta. Confira se a pasta do projeto está certa (botão da pasta) ou digite o comando num terminal comum.');
      porta = Number(d0.porta) || 0;
      if (d0.falta === 'node') throw new Error('Falta o Node.js neste computador. Instale em nodejs.org e clique em Iniciar de novo.');
      if (d0.falta && d0.falta !== 'node' && usar !== 'instalar') {
        if (!d0.alternativa) throw new Error(`Falta o ${d0.falta} neste computador${d0.instalarGerenciador ? `. Para instalar, rode: ${d0.instalarGerenciador}` : ''}.`);
        usar = 'npm';
        aviso = `[trama] O ${d0.falta} não está instalado neste computador. Rodando com npm: ${d0.alternativa.comando}`;
      }
    }
    // "Instalar as bibliotecas", depois de atualizar o projeto (0.46): o comando sai da lista fixa do rodar.cjs
    const instala = preset === 'shell' && opts.usar === 'bibliotecas' && !daFrota ? rodar.instalador(cwd) : '';
    // na cópia de um agente não pergunta: a pessoa já deixou ele trabalhar neste projeto
    if (!daFrota && cwd !== os.homedir() && (instala || PROGRAMA_DELE.has(preset))) {
      await deixaRodar(cwd, instala || (preset === 'rodar' ? rodar.detect(cwd, { usar })?.comando : PRESETS[preset].cmd) || '');
      if (saindo) throw new Error('O trama está fechando.');
    }
    const p = loadPty().spawn(sh.file, sh.args, {
      name: 'xterm-256color', cols: Math.max(20, Math.min(400, Number(opts.cols) || 100)), rows: Math.max(5, Math.min(200, Number(opts.rows) || 28)),
      cwd, env: { ...envComPath(), TERM_PROGRAM: 'Trama', COLORTERM: 'truecolor' },
    });
    const s = { p, buf: old?.buf ? old.buf + '\r\n' : '', preset, cwd, alive: true, logQ: '', started: Date.now(), aviso };
    sessions.set(key, s);
    s.logQ += `\n===== ${new Date().toISOString()} · ${PRESETS[preset].name} · ${cwd} =====\n`;
    let typed = false;
    const ps = /pwsh|powershell/i.test(sh.file);
    // O aviso vai junto da linha digitada: escrito antes, some quando o PowerShell limpa a tela ao abrir (0.29.1).
    const cmdLine = preset === 'rodar' ? linhaComAviso(aviso, rodar.linha(rodar.detect(cwd, { usar }), ps), ps) : instala ? rodar.linha({ comando: instala }, ps) : linhaIa;
    s.cmdLine = cmdLine; s.porta = porta;
    const typeCmd = () => { if (typed || !cmdLine) return; typed = true; p.write(cmdLine + '\r'); };
    p.onData((d) => {
      s.buf = (s.buf + d).slice(-MAX_BUF);
      s.desde = ((s.desde || '') + d).slice(-600); // só o que saiu depois do último "rodar": a falha de antes não conta de novo
      s.logQ += d;
      if (s.logQ.length > 8000) flushLog(key, s);
      send('term:data', key, d);
      // o comando do botão Rodar falhou (programa ausente, erro de instalação, servidor caiu): avisa o card
      if (preset === 'rodar' && !s.failed && s.desde.includes(rodar.MARCA)) {
        s.failed = true; send('term:fail', key, true);
        // falhou com a porta já atendendo: quem está nela é outro programa, e não o servidor deste terminal (0.43)
        s.alheia = rodar.portaAberta(porta).catch(() => false);
      }
      // depois da falha a pessoa rodou outro comando e o servidor subiu: o card deixa de dizer "falhou"
      else if (s.failed && rodar.SUBIU.test(d)) { s.failed = false; send('term:fail', key, false); }
      if (!typed) setTimeout(typeCmd, 250);
      if (daFrota) mexeu(daFrota); // o comando pode ter mudado arquivos da cópia: o trama conta de novo
    });
    setTimeout(typeCmd, 1500);
    p.onExit(({ exitCode }) => { s.alive = false; clearInterval(s.vigia); flushLog(key, s); send('term:exit', key, exitCode); });
    s.timer = setInterval(() => flushLog(key, s), 3000);
    // Rodar: o status segue o servidor de verdade (a porta), não só o terminal aberto (0.28).
    if (porta) {
      let ocupado = false;
      s.vigia = setInterval(async () => {
        if (!s.alive || ocupado) return;
        ocupado = true;
        const up = await rodar.portaAberta(porta).catch(() => false), alheia = up && s.failed && await s.alheia;
        ocupado = false;
        if (!up) s.alheia = undefined; // a porta ficou livre: quem atender nela daqui em diante é deste terminal
        if (alheia) return;
        if (up === !!s.up && s.up !== undefined) return;
        if (up) { s.up = true; if (s.failed) { s.failed = false; send('term:fail', key, false); } send('term:server', key, true); }
        else if (s.up) { s.up = false; send('term:server', key, false); }
      }, 3000);
    }
    return { buffer: s.buf, running: true, preset, cwd, aviso };
  }

  /**
   * "Rodar agora" com o terminal Rodar já aberto (0.29): depois de Ctrl+C o shell fica vivo no prompt e o
   * term:start não faz nada. Aqui o mesmo comando do projeto é digitado de novo nesse shell, mas só quando o
   * servidor caiu, falhou ou nunca subiu (nunca por cima de um servidor rodando ou ainda subindo).
   */
  ipcMain.handle('term:rerun', async (e, id) => {
    trusted(e);
    const s = sessions.get(safeId(id));
    if (!s || !s.alive) return 'parado';
    if (s.preset !== 'rodar' || !s.cmdLine) return 'nao';
    if (s.porta && await require('./rodar.cjs').portaAberta(s.porta).catch(() => false)) return 'rodando';
    // a porta está fechada (visto acima). Se ela já atendeu alguma vez, o servidor caiu, mesmo que o vigia ainda não tenha visto
    const parado = s.up !== undefined || s.failed || Date.now() - s.started > 30_000;
    if (!parado) return 'subindo';
    if (s.failed) { s.failed = false; send('term:fail', safeId(id), false); }
    s.up = undefined; s.started = Date.now(); s.desde = '';
    s.p.write(s.cmdLine + '\r');
    return 'ok';
  });

  ipcMain.handle('term:attach', (e, id) => {
    trusted(e);
    const s = sessions.get(safeId(id));
    return s ? { buffer: s.buf, running: s.alive, preset: s.preset, cwd: s.cwd, failed: !!s.failed, server: s.up, aviso: s.aviso || '' } : { buffer: '', running: false };
  });
  ipcMain.on('term:write', (e, id, data) => {
    if (e.sender !== getMain()?.webContents) return;
    const s = sessions.get(safeId(id)), x = String(data).slice(0, 100_000);
    if (s?.alive) if (s.teclado) s.teclado.pessoa(x); else s.p.write(x);
  });
  ipcMain.on('term:resize', (e, id, cols, rows) => {
    if (e.sender !== getMain()?.webContents) return;
    const s = sessions.get(safeId(id));
    if (s?.alive) try { s.p.resize(Math.max(20, Math.min(400, cols | 0)), Math.max(5, Math.min(200, rows | 0))); } catch { /* já fechou */ }
  });
  ipcMain.handle('term:stop', (e, id) => {
    trusted(e);
    const s = sessions.get(safeId(id));
    if (s?.alive) fecharTerminal(s.p);
    return true;
  });
  ipcMain.handle('term:clear', (e, id) => {
    trusted(e);
    const key = safeId(id);
    const s = sessions.get(key);
    if (s) { s.buf = ''; s.logQ = ''; }
    try { fs.rmSync(path.join(LOGS, key + '.log')); } catch { /* não havia */ }
    return true;
  });

  /**
   * Terminal de um agente da frota (electron/frota.cjs, 0.41): abre o programa direto, sem shell no meio, e aparece
   * para a tela como qualquer outro terminal (attach, write, resize). Só o processo principal chama isto.
   * `teclas`: { onde, limpa } de electron/digitado.cjs. O trama e a pessoa digitam no mesmo terminal, e um não envia o texto
   * do outro.
   */
  function abrir(id, { file, args, cwd, env, nome, aoTexto, aoSair, teclas, preset = 'frota' }) {
    const key = safeId(id), old = sessions.get(key);
    if (old?.alive) throw new Error('Este terminal já está aberto.');
    if (saindo) throw new Error('O trama está fechando.'); // uma tarefa ainda sendo preparada não abre um agente depois da saída
    const guarda = preset !== 'preparo'; // entrar na conta mostra códigos: isso não vai para o histórico em disco
    const p = loadPty().spawn(file, args, { name: 'xterm-256color', cols: 110, rows: 32, cwd, env: { ...env, TERM_PROGRAM: 'Trama', COLORTERM: 'truecolor' } });
    const s = { p, buf: old?.buf && preset === 'frota' ? old.buf + '\r\n' : '', preset, cwd, alive: true, logQ: guarda ? `\n===== ${new Date().toISOString()} · ${nome} · ${cwd} =====\n` : '', started: Date.now(), aviso: '' };
    s.teclado = teclado((d) => { if (s.alive) p.write(d); }, teclas); sessions.set(key, s);
    p.onData((d) => { s.buf = (s.buf + d).slice(-MAX_BUF); if (guarda) s.logQ += d; if (s.logQ.length > 8000) flushLog(key, s); send('term:data', key, d); aoTexto(d); });
    p.onExit(({ exitCode }) => { s.alive = false; clearInterval(s.timer); flushLog(key, s); send('term:exit', key, exitCode); aoSair(exitCode); });
    s.timer = setInterval(() => flushLog(key, s), 3000);
    return { ...s.teclado, write: (d) => { if (s.alive) p.write(d); }, kill: () => { if (s.alive && !saindo) fecharTerminal(p); } }; // ao sair, quem fecha é fecharTodos: uma pergunta só
  }
  /** A tarefa acabou: esquece o terminal e apaga o histórico dele. */
  function esquecer(id) {
    const key = safeId(id), s = sessions.get(key);
    if (s?.alive) return;
    sessions.delete(key);
    fs.rm(path.join(LOGS, key + '.log'), { force: true }, () => {});
  }

  /** A cópia de uma tarefa da frota vai ser apagada: fecha os terminais que a pessoa abriu dentro dela. */
  function fecharEm(pasta) {
    const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } }, base = real(pasta);
    for (const s of sessions.values()) {
      if (!s.alive || s.preset === 'frota') continue;
      const r = path.relative(base, real(s.cwd));
      if (r === '' || (!r.startsWith('..') && !path.isAbsolute(r))) fecharTerminal(s.p);
    }
  }

  /**
   * Em quantos terminais da pessoa este programa está aberto: os cards dele e, no Mac e no Linux, também quem o digitou
   * num terminal comum (no Windows o sistema não conta qual programa está na frente). Card aberto conta mesmo que a pessoa
   * já tenha saído do agente: na dúvida ele está em uso, e a atualização espera.
   */
  const usando = (bin) => {
    const naFrente = (s) => { try { return WIN ? '' : path.basename(String(s.p.process || '')); } catch { return ''; } };
    return [...sessions.values()].filter((s) => s.alive && own(PRESETS, s.preset) && (PRESETS[s.preset].bin === bin || naFrente(s) === bin)).length;
  };

  let saindo = false, falta = null;
  /** O trama vai fechar: todos de uma vez, os da pessoa e os dos agentes. A Frota chama antes, assim que acaba de gravar. */
  const fecharTodos = () => {
    if (saindo) return; saindo = true;
    for (const [k, s] of sessions) { flushLog(k, s, true); clearInterval(s.timer); clearInterval(s.vigia); }
    falta = encerrarTerminais([...sessions.values()].filter((s) => s.alive));
  };
  // "will-quit", e não "before-quit": ali a pessoa ainda pode escolher Voltar. Aqui as janelas já fecharam, e a espera não se vê
  app.on('will-quit', (e) => { fecharTodos(); if (falta) { e.preventDefault(); void falta.catch(() => {}).then(() => { falta = null; for (const [k, s] of sessions) flushLog(k, s, true); app.quit(); }); } });
  return { abrir, esquecer, fecharEm, usando, fecharTodos };
}

module.exports = { setup, PRESETS, linhaAgente, linhaComAviso };
