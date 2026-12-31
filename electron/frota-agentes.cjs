// Frota (0.41): como o trama conversa com cada agente de código.
//
// O motor (frota.cjs) fala uma língua só, a dos ganchos do Claude Code. Aqui fica o que muda de um programa para o
// outro: como abrir, o que escrever antes, como ler cada aviso, quem decide um pedido e como responder.
//
// Conferido rodando os programas de verdade em dezembro de 2026 (Cursor CLI 2026.12.15, Antigravity CLI 1.6.2 e GitHub
// Copilot CLI 1.0.129), sem conta e com serviços de mentira no lugar dos da internet. Os nomes dos avisos e dos arquivos
// são deles e podem mudar: aviso desconhecido é ignorado, e ferramenta desconhecida sempre espera a pessoa.
//
// A regra é uma só: edita livre na cópia; só olhar passa direto; comando, ferramenta de fora, pasta que muda o que o
// agente pode fazer e tudo o que fica fora da cópia esperam a pessoa no quadro.
const fs = require('./disco.cjs');
const path = require('node:path');
const { fileURLToPath } = require('node:url');
const R = require('./frota-regras.cjs');
const C = require('./conexoes-agentes.cjs');

/* ---------- caminhos ---------- */
/** Caminho de verdade, mesmo de um arquivo que ainda não existe. null = atalho quebrado: não dá para saber onde cai. */
function real(p) {
  for (let a = p, resto = []; ;) {
    try { return path.join(fs.realpathSync.native(a), ...resto); } catch { /* ainda não existe: sobe uma pasta */ }
    try { if (fs.lstatSync(a).isSymbolicLink()) return null; } catch { /* não existe mesmo */ }
    const pai = path.dirname(a); if (pai === a) return p;
    resto.unshift(path.basename(a)); a = pai;
  }
}
/** Alguns aceitam "file://" no lugar do caminho: sem trocar, um arquivo de fora pareceria estar dentro da cópia. */
const semUri = (p) => { try { return /^file:/i.test(p) ? fileURLToPath(p) : p; } catch { return p; } };
/** O nome do servidor em "\\servidor\pasta". */
const servidor = (p) => (/^[\\/]{2}[^\\/]/.test(p) ? p.split(/[\\/]+/)[1].toLowerCase() : '');
/**
 * Onde `f` cai de verdade, lido a partir de `base`. null = não dá para saber. Com ".." depois de um atalho há duas
 * respostas: uns programas só cortam o nome da pasta, o terminal sobe a partir de onde o atalho leva. Só vale se as
 * duas derem no mesmo lugar.
 */
function cai(f, base) {
  const nome = real(path.resolve(base, f)); if (!nome || !/(?:^|[\\/])\.\.(?:[\\/]|$)/.test(f)) return nome;
  let a = path.isAbsolute(f) ? path.parse(path.resolve(base, f)).root : real(base);
  for (const p of f.slice(path.parse(f).root.length).split(path.sep === '/' ? '/' : /[\\/]/)) if (a && p && p !== '.') a = p === '..' ? path.dirname(a) : real(path.join(a, p));
  return a === nome ? nome : null;
}
/** De `pasta` até `f` (lido a partir de `base`). null = fica fora, também por atalho, ou não dá para saber onde fica. */
function dentro(f, pasta, base) {
  if (servidor(f) && servidor(f) !== servidor(pasta)) return null; // só de perguntar por ele, o Windows já se apresenta ao servidor
  const casa = real(pasta), alvo = cai(f, base); if (!casa || !alvo) return null;
  const r = path.relative(casa, alvo);
  return r === '..' || r.startsWith('..' + path.sep) || path.isAbsolute(r) ? null : r || '.';
}
/** O mesmo, para o caminho que um agente mandou. */
function relDentro(arquivo, pasta, base = pasta) {
  const f = typeof arquivo === 'string' ? semUri(arquivo) : '';
  return !f || /^~|^[a-z][a-z\d+.-]+:/i.test(f) ? null : dentro(f, pasta, base); // "~", ou um endereço (duas letras ou mais, para não confundir com C:)
}
/** Dentro da cópia, mas mudam o que o agente pode fazer (ganchos, ferramentas, regras) ou para onde o Git aponta. */
const GUARDADO = /(?:^|\/)(?:\.(?:agents?|cursor|claude|codex|gemini|husky|githooks?|vscode|git)|_agents?)(?:\/|$)|(?:^|\/)\.github\/(?:copilot|hooks)(?:\/|$)|(?:^|\/)(?:hooks|mcp|\.mcp|mcp_config)\.json$/i;
/** O Windows ignora ponto e espaço no fim de um nome (".git." é o ".git") e o que vem depois de ":"; o Mac, letras que não aparecem. */
const guardado = (rel) => GUARDADO.test(rel.split(/[\\/]/).map((x) => x.replace(/\p{DI}/gu, '').replace(/(?<=.):.*$/s, '').replace(/(?<=[^. ])[. ]+$/, '')).join('/'));

/* ---------- só olhar ---------- */
/** Letras que o terminal pode entender de outro jeito: espaços diferentes, traços e aspas curvas (o PowerShell aceita). */
const ESTRANHA = /[\p{C}\p{Z}\u2010-\u2015\u2018-\u201f]/u;
/** "*", "?" e "[" fora de aspas viram nomes de arquivo. Aqui trocam de letra, para não se misturar com os que são só texto. */
const CURINGA = { '*': '\ue000', '?': '\ue001', '[': '\ue002' }, temCuringa = (w) => /[\ue000-\ue002]/.test(w);
/**
 * Separa uma linha de comando em comandos e palavras, como o terminal faria. null = tem algo além disso: variável,
 * comando dentro de comando, gravação em arquivo, aspas abertas.
 */
function comandosDe(c, win) {
  if (ESTRANHA.test(c.replace(/[ \t\n]/g, '')) || (win && /[%^]/.test(c))) return null;
  const l = [[]]; let p = null, q = '', solta = true; // solta = a palavra está sem aspas nem barra
  const fecha = () => { if (p !== null) l.at(-1).push(p); p = null; solta = true; };
  for (let i = 0; i < c.length; i++) {
    const x = c[i];
    if (q === "'") { if (x === "'") q = ''; else p += (win && CURINGA[x]) || x; continue; }
    if (x === '\\' && !win) { const y = c[++i]; if (y === undefined || y === '\n') return null; p = (p ?? '') + (q && !/[$`"\\]/.test(y) ? x + y : y); solta = false; continue; } // entre aspas, a barra só vale antes destes
    if (/[\n`$(){}!<]/.test(x)) return null;
    if (q) { if (x === q) q = ''; else p += (win && CURINGA[x]) || x; continue; }
    if (x === "'" || x === '"') { q = x; p ??= ''; solta = false; continue; }
    if (/\s/.test(x)) { fecha(); continue; }
    if (x === '&' && c[i + 1] === '>') { if (win) return null; fecha(); continue; } // "..&>x" é ".." e, à parte, a saída
    if (x === '>') { // só jogar a saída fora, ou juntar as duas
      const m = /^>(?:&[12]|>?\s?(?:\/dev\/null|\$null))(?=[\s;|&]|$)/.exec(c.slice(i)); if (!m) return null;
      if (solta && /^[12]$/.test(p ?? '')) p = null;
      fecha(); i += m[0].length - 1; continue;
    }
    if (x === '|' || x === ';' || x === '&') { fecha(); if (c[i + 1] === x) i++; l.push([]); continue; }
    if (p === null && (x === '#' || (x === '=' && /[\w./-]/.test(c[i + 1] ?? '')))) return null; // no zsh, "=ls" é o endereço do programa ls
    p = (p ?? '') + (CURINGA[x] || x);
  }
  if (q) return null;
  fecha();
  return l.filter((x) => x.length);
}
const OLHA = new Set(['ls', 'pwd', 'cat', 'head', 'tail', 'wc', 'grep', 'egrep', 'fgrep', 'stat', 'date', 'which', 'echo', 'true', 'cut', 'nl', 'tr', 'du', 'diff', 'cmp', 'comm', 'basename', 'dirname', 'realpath', 'readlink']);
const OLHA_WIN = new Set(['dir', 'where', 'type', 'get-childitem', 'get-content', 'get-location', 'get-item', 'get-command', 'select-string', 'select-object', 'measure-object', 'sort-object', 'format-table', 'format-list', 'out-string', 'test-path', 'resolve-path', 'gci', 'gc', 'sls']);
const VERSAO = new Set(['node', 'npm', 'git', 'python', 'python3']); // yarn, pnpm e cargo rodam um arquivo do projeto antes de dizer a versão
const GIT_OLHA = new Set(['status', 'diff', 'log', 'show', 'blame', 'ls-files', 'rev-parse', 'shortlog', 'describe', 'grep']);
/** Letras do Git que levam um valor colado: o que vem depois delas é texto, não opção ("-STODO" procura TODO). */
const GIT_LEVA = { grep: 'efABCm' }, letra = (x, leva, qual) => new RegExp(`^-[^-${leva}${qual}]*[${qual}]`).test(x);
/** Um comando do Git só de olhar: as pastas de "-C", o nome dele e o que vem depois. null = não é. */
function gitOlha(a) {
  let i = 0; const onde = [];
  for (;;) { if (a[i] === '--no-pager') i++; else if (a[i] === '-C' && a[i + 1]) { onde.push(a[i + 1]); i += 2; } else break; }
  const [sub, ...r] = a.slice(i), tudo = r.join(' '); if (onde.some(temCuringa)) return null;
  const sim = GIT_OLHA.has(sub) ? !r.some((x) => /^--(?:o[=pu]|ext)/.test(x) || letra(x, GIT_LEVA[sub] ?? 'SGLUMCBlnX', 'O'))
    : (sub === 'remote' && /^(?:-v)?$/.test(tudo)) || (sub === 'stash' && tudo === 'list') || (sub === 'branch' && /^(?:(?:-a|-r|-v|-vv|--list|--all|--show-current)(?: |$))*$/.test(tudo));
  return sim ? { onde, sub, resto: r } : null;
}
/** As opções que fazem um programa de olhar ler uma lista de arquivos de qualquer lugar, gravar, apagar ou rodar outro. */
const NUNCA = { du: /^--f/, wc: /^--f/, rg: /^--(?:pre|hostname)/, tree: /^-\w*[oR]|^--output/, find: /^-(?:exec|ok|delete|fprint|fls|files0)/, sort: /^--|^-\w*[oST]/, date: /^-\w*s|^--s|^\d{6}/ };
/** As opções que fazem um programa entrar nos atalhos que achar pelo caminho. No Windows antigo, a procura por pastas já entra. */
const SEGUE = { grep: /^-\w*[RS]|^--de/, ls: /^-\w*L|^--de/, du: /^-\w*L|^--de/, rg: /^-\w*L|^--fo/, tree: /^-\w*l/, find: /^-(?:L|follow)$/, diff: /^-\w*r|^--rec/ };
SEGUE.egrep = SEGUE.fgrep = SEGUE.grep;
const SEGUE_WIN = { ...SEGUE, ls: /^-(?:r|fol)/i }; for (const n of ['dir', 'gci', 'get-childitem']) SEGUE_WIN[n] = SEGUE_WIN.ls;
/** "test" compara textos e olha arquivos. Conta fica de fora: uma conta pode chamar um comando (test 'x[$(rm -rf .)]' -eq 1). */
function testeSimples(a) {
  const i = a.findIndex((x) => x === '-a' || x === '-o'); if (i > 0) return testeSimples(a.slice(0, i)) && testeSimples(a.slice(i + 1));
  return !a.some(temCuringa) && ((a.length === 2 && /^-[defhLnrswxz]$/.test(a[0])) || (a.length === 3 && a[1] === '='));
}
/** O mesmo cuidado no "printf": nomes de arquivo achados por "*" só entram em "%s", que não faz conta. */
function printfSimples(a) {
  const depois = a[0] === '--', [f, ...r] = depois ? a.slice(1) : a;
  return f !== undefined && (depois || !f.startsWith('-')) && !temCuringa(f) && ![f, ...r].some((x) => /[$`]/.test(x)) && (/^(?:[^%]|%[s%])*$/.test(f) || !r.some(temCuringa));
}
/** Um comando só, já separado em palavras: ele só olha? */
function comandoOlha([cmd, ...a], win) {
  const n = win ? cmd.toLowerCase() : cmd, tem = (re) => a.some((x) => re.test(x));
  if (a.length === 1 && (a[0] === '--version' || (n !== 'git' && /^-[vV]$/.test(a[0]))) && VERSAO.has(n)) return true;
  if (n === 'cd') return a.length === 1 && !/^[-+]|^$/.test(a[0]) && !temCuringa(a[0]); // sozinho, vai para a pasta da pessoa
  if (Object.hasOwn(NUNCA, n) && tem(NUNCA[n])) return false;
  if (n === 'date') return !a.some(temCuringa);
  if (n === 'test') return testeSimples(a);
  if (n === 'printf') return printfSimples(a);
  if (OLHA.has(n) || (win && OLHA_WIN.has(n))) return true;
  if (n === 'command') return a.length === 2 && a[0] === '-v';
  // nestes, um arquivo com nome de opção ("-delete") viraria opção de verdade no lugar do "*"
  if (tem(/^[\ue000-\ue002]/)) return false;
  if (n === 'git') return !!gitOlha(a);
  if (/^(?:rg|tree|find|sort)$/.test(n)) return true;
  if (n === 'uniq') return !a.some(temCuringa) && a.filter((x) => x === '-' || !x.startsWith('-')).length <= 1; // o segundo arquivo é onde ele grava
  return n === 'sed' && a[0] === '-n' && /^\d+(?:,(?:\d+|\$))?p$/.test(a[1] ?? '') && !a.slice(2).some((x) => x.startsWith('-'));
}
/** Quantos nomes dá para conferir na hora. Passou disso, a pessoa decide: a tela não pode travar. */
const MAX_NOMES = 20_000;
const ehAtalho = (f) => { try { return fs.lstatSync(f).isSymbolicLink(); } catch { return false; } };
const nomesDe = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch { return []; } }; // arquivo, ou não existe
/** O que um pedaço com "*" encontraria. Na dúvida ("[a-z]"), aceita a mais. */
const padrao = (p) => new RegExp(`^${p.replace(/\ue002.*/s, '\ue000').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\ue000/g, '.*').replace(/\ue001/g, '.')}$`, 'is');
/** Tudo o que os "*" encontrariam a partir de `dir` fica na cópia? */
function acha(dir, [p, ...resto], pasta, conta) {
  if (p === undefined) return true;
  if (!temCuringa(p)) return (!p || dentro(p, pasta, dir) !== null) && acha(path.join(dir, p), resto, pasta, conta);
  const nomes = nomesDe(dir); if ((conta.n -= nomes.length) < 0) return false;
  // "**" pode ser só um "*", ou esta pasta e todas as de baixo. "***" ainda entra nos atalhos
  if (/^\ue000{2,}$/.test(p)) return p.length === 2 && acha(dir, ['\ue000', ...resto], pasta, conta) && (!resto.length || acha(dir, resto, pasta, conta)) && nomes.every((e) => !e.isDirectory() || acha(path.join(dir, e.name), [p, ...resto], pasta, conta));
  const re = padrao(p);
  return nomes.every((e) => !re.test(e.name) || ((!e.isSymbolicLink() || dentro(e.name, pasta, dir) !== null) && (!resto.length || acha(path.join(dir, e.name), resto, pasta, conta))));
}
/** A palavra pode levar para fora da cópia, vista a partir de `cwd`? Vale também para o que um "*" encontraria. */
function ficaDentro(w, cwd, pasta) {
  if (w.startsWith('~') || (path.sep === '/' && /^[a-z]:/i.test(w))) return false;
  const partes = w.split('/'), i = partes.findIndex(temCuringa); if (i < 0) return dentro(w, pasta, cwd) !== null;
  if (partes.some((x) => temCuringa(x) && x.startsWith('.')) || partes.slice(i).includes('..')) return false; // ".*" também acha ".."
  if (!i && nomesDe(cwd).some((e) => e.name.startsWith('-') && padrao(partes[0]).test(e.name))) return false; // um arquivo chamado "-R" viraria opção no lugar do "*"
  const comeco = partes.slice(0, i).join('/') || (w.startsWith('/') ? '/' : '.');
  return dentro(comeco, pasta, cwd) !== null && acha(cai(comeco, cwd), partes.slice(i), pasta, { n: MAX_NOMES });
}
/**
 * O Git obedece à configuração da pasta em que roda, e ela pode mandar rodar programas. Só vale o Git desta cópia: nada
 * de outro repositório no caminho, nem um "cru" (sem pasta .git), que o agente montaria só escrevendo arquivos.
 */
function gitDaCopia(dir, { pasta, raiz = pasta, elo }) {
  const topo = real(raiz), tem = (d, n) => { try { fs.lstatSync(path.join(d, n)); return true; } catch { return false; } };
  for (let d = real(dir); d !== topo; d = path.dirname(d)) if (!d || d === path.dirname(d) || tem(d, '.git') || tem(d, 'HEAD')) return false;
  try { return fs.lstatSync(path.join(topo, '.git')).isFile() && fs.readFileSync(path.join(topo, '.git'), 'utf8') === elo; } catch { return false; }
}
/** As pastas em que um programa que entra em atalhos vai olhar. Na dúvida, a pasta atual entra junto. */
function ondeOlha(n, a, win) {
  const l = [], pasta = (w) => (temCuringa(w) ? w.split('/').slice(0, w.split('/').findIndex(temCuringa)).join('/') || (w.startsWith('/') ? '/' : '.') : w);
  // a letra ou o nome destas opções leva a palavra seguinte, que não é um arquivo
  const leva = win && /^(?:ls|dir|gci|get-childitem)$/.test(n) ? /^-(?!(?:r\w*|f|fi|file|fo\w*|d|directory|h\w*|n\w*|p\w*|literalp\w*|lp)$)\w+$/i : /grep$/.test(n) ? /^-(?:(?![efABCmdD])\w)*[efABCmdD]$/ : null;
  if (!leva) return [...(n === 'diff' ? [] : ['.']), ...a.filter((w) => !w.startsWith('-')).map(pasta)];
  let falta = /grep$/.test(n), certo = true; // falta = ainda não vi o que se procura
  for (let i = 0; i < a.length; i++) {
    const w = a[i]; if (!w.startsWith('-') || w === '-') { l.push(w); continue; }
    if (w === '--') { l.push(...a.slice(i + 1)); break; }
    if (/^--/.test(w)) certo &&= /=|^--(?:color|recursive|dereference-recursive|line-number|ignore-case|files-with-matches|fixed-strings|extended-regexp|word-regexp)$/.test(w); else if (falta && /^-(?:(?![efABCmdD])\w)*[ef]/.test(w)) falta = false;
    if (leva.test(w)) i++;
  }
  if (falta) l.shift();
  return certo && l.length ? l.slice(0, win ? 1 : undefined).map(pasta) : ['.', ...l.map(pasta)];
}
/** Entrando em todas as pastas e atalhos a partir daqui, tudo fica na cópia? */
function semSaida(l, pasta) {
  const vistas = new Set(); let n = MAX_NOMES;
  for (const fila = [...l]; fila.length;) {
    const d = fila.pop(); if (!d) return false; if (vistas.has(d)) continue; vistas.add(d);
    const nomes = nomesDe(d); if ((n -= nomes.length) < 0) return false;
    for (const e of nomes) {
      const f = path.join(d, e.name); if (e.isDirectory()) { fila.push(f); continue; } if (!e.isSymbolicLink()) continue;
      const r = real(f); if (!r) continue; if (dentro(r, pasta, pasta) === null) return false; fila.push(r); // atalho quebrado não leva a nada
    }
  }
  return true;
}
/** Onde está o que se procura num grep, que não é um caminho ("/api/pedidos"). -1 = veio numa opção. */
function ondeBusca(a) {
  const k = a.indexOf('--'), antes = k < 0 ? a : a.slice(0, k); if (antes.some((w) => /^-\w*[ef]|^--(?:re|fi|exclude-f|ignore-f)/.test(w))) return -1;
  const i = antes.findIndex((w) => !w.startsWith('-')); return i < 0 && k >= 0 ? k + 1 : i;
}
const PROGRAMA_WIN = ['.com', '.exe', '.bat', '.cmd', '.vbs', '.js', '.wsf', '.ps1'];
/**
 * O comando só olha, e só dentro da cópia? A lista é pequena de propósito: o que foge dela vai para o quadro, e a pessoa
 * decide. Palavra com cara de caminho é conferida de verdade, inclusive por atalho.
 */
function soLe(comando, x) {
  const { pasta, cwd = pasta, win = false } = x, c = String(comando ?? '').trim();
  if (!c || c.length > 600 || R.perigoDe(c)) return false;
  const l = comandosDe(c, win);
  if (!l?.length || R.perigoDe(l.map((p) => p.join(' ')).join('\n'))) return false;
  let casas = [cwd]; // onde cada parte pode estar rodando: "a || cd b; c" roda c em qualquer uma das duas pastas
  for (const p of l) {
    if (!comandoOlha(p, win)) return false;
    const n = p[0].toLowerCase(), palavras = []; let a = p.slice(1), aqui = casas, busca = /^(?:[ef]?grep|rg)$/.test(n);
    // o cmd.exe procura o programa primeiro na pasta em que está: ali, um "npm.cmd" do agente rodaria no lugar do de verdade
    if (win && casas.some((d) => PROGRAMA_WIN.some((e) => fs.existsSync(path.join(d, n + e))))) return false;
    if (n === 'git' && a[0] !== '--version') {
      const g = gitOlha(a); a = g.resto; busca = g.sub === 'grep';
      aqui = casas.map((d) => g.onde.reduce((o, y) => (o && ficaDentro(win ? y.replace(/\\/g, '/') : y, o, pasta) ? cai(y, o) : null), d));
      if (!aqui.every((d) => d && gitDaCopia(d, x))) return false;
    }
    const so = busca ? ondeBusca(a) : -1, texto = /^(?:echo|printf|basename|dirname|true)$/.test(n);
    for (const w0 of a.filter((w, i) => i !== so || temCuringa(w))) for (const w1 of win ? w0.replace(/\\/g, '/').split(',') : [w0]) {
      const w = /^-[^=:]*[=:]/.test(w1) ? w1.slice(w1.search(/[=:]/) + 1) : w1;
      if (texto) { if (temCuringa(w) || w.startsWith('~')) palavras.push(w); continue; } // estes só repetem o que recebem: "/api" não é lido
      if (win && n !== 'git' && /:/.test(w.replace(/^[a-z]:/i, ''))) return false; // "Env:", "FileSystem::C:", "a.txt:escondido": lugares que não são pastas
      if (w.startsWith('-') ? /[/~]|\.\./.test(w) || temCuringa(w) || (w.length < 256 && aqui.some((d) => [...w].some((_, k) => ehAtalho(path.resolve(d, w.slice(k)))))) // "-fatalho"
        : /\/|^~|^\.\.$|^[a-z]:/i.test(w) || temCuringa(w) || n === 'cd' || aqui.some((d) => ehAtalho(path.resolve(d, w)))) palavras.push(w);
    }
    if (palavras.some((w) => /^-./.test(w) || aqui.some((d) => !ficaDentro(w, d, pasta)))) return false;
    const segue = (win ? SEGUE_WIN : SEGUE)[n];
    if (segue && a.some((w) => segue.test(w)) && !semSaida(aqui.flatMap((d) => ondeOlha(n, win ? a.flatMap((w) => w.replace(/\\/g, '/').split(',')) : a, win).map((w) => cai(w, d))), pasta)) return false;
    if (n === 'cd') { casas = [...new Set([...casas, ...casas.map((d) => path.resolve(d, palavras[0]))])]; if (casas.length > 16) return false; }
  }
  return true;
}

/* ---------- quem decide ---------- */
const TERMINAL = /^(?:Bash|PowerShell)$/, EDITA = /^(?:Edit|MultiEdit|Write|NotebookEdit)$/;
/**
 * 'livre' = segue sem perguntar · 'quadro' = espera a pessoa. `x.pasta` é a pasta em que o agente trabalha. Uma conexão da IA que a
 * pessoa ligou (`x.nossas`) passa por aqui: quem pergunta, no nível que ela escolheu, é o trama (electron/conexoes.cjs), uma vez só.
 */
function quemDecide(ferramenta, input, x, cwd = '') {
  if (C.ehNossa(ferramenta, x.nossas)) return 'livre';
  const base = path.resolve(x.pasta, semUri(cwd || '.')), le = (p) => relDentro(p, x.pasta, base) !== null || lePasta(p, x);
  if (TERMINAL.test(ferramenta)) return relDentro(cwd || '.', x.pasta) !== null && soLe(input?.command, { ...x, cwd: base }) ? 'livre' : 'quadro';
  if (EDITA.test(ferramenta)) return R.arquivosDe(input).every((f) => { const r = relDentro(f, x.pasta, base); return r !== null && !guardado(r); }) ? 'livre' : 'quadro';
  if (ferramenta === 'Read') return le(input?.file_path) ? 'livre' : 'quadro';
  if (/^(?:Grep|Glob|LS)$/.test(ferramenta)) return lugares(ferramenta, input).every((p) => p !== null && le(p)) ? 'livre' : 'quadro';
  return /^(?:Agent|Task|TodoWrite|WebSearch|ListMcpResources)$/.test(ferramenta) ? 'livre' : 'quadro';
}
/** Onde uma procura vai olhar. No Glob, o próprio padrão pode apontar para fora ("/home/ana/**", "{src,/home}/*"). null = não dá para saber. */
function lugares(ferramenta, i) {
  const l = [i?.path, i?.file_path, i?.target_directory, i?.directory, ...(Array.isArray(i?.paths) ? i.paths : [])].filter((p) => p !== undefined && p !== null && p !== '');
  const p = ferramenta === 'Glob' ? String(i?.pattern ?? i?.glob_pattern ?? '').replace(/\\/g, '/') : '';
  if (/(?:^|[/{,(|])\.\.(?=[/},)|]|$)|[{,(|]\s*(?:[/~]|[a-z]:)/i.test(p)) return [null];
  const partes = p.split('/'), k = partes.findIndex((x) => /[*?[{(!]/.test(x)), fixo = (k < 0 ? partes : partes.slice(0, k)).join('/');
  return [...l, ...(fixo ? [fixo] : p.startsWith('/') ? ['/'] : [])];
}
/** Fora da cópia, o agente ainda lê o que é dele: a pasta desta tarefa e as habilidades da pessoa. */
function lePasta(arquivo, { fora, casa, pasta }) {
  if (fora && relDentro(arquivo, fora, pasta) !== null) return true;
  const r = casa ? relDentro(arquivo, casa, pasta) : null;
  return r !== null && /^\.(?:cursor|claude|codex|agents|copilot|gemini)[\\/](?:skills|skills-cursor|plugins|commands|rules)[\\/]/i.test(r);
}
/**
 * O projeto traz ordens próprias para agentes (ganchos, ferramentas externas)? Elas rodam programas sem passar pelo
 * quadro. Aí o trama não confirma a pasta sozinho: a pergunta de confiança do programa fica para a pessoa.
 */
function trazOrdens(pasta) {
  const ler = (f) => { try { return fs.readFileSync(path.join(pasta, f), 'utf8'); } catch { return ''; } }, tem = (f) => fs.existsSync(path.join(pasta, f));
  if (['.cursor/mcp.json', '.mcp.json', '.vscode/mcp.json', '.github/mcp.json', '.github/hooks', '.agents/hooks.json', '.agents/plugins', '.agents/mcp_config.json', '.codex/hooks.json'].some(tem)) return true;
  if (['.claude/settings.json', '.claude/settings.local.json', '.gemini/settings.json', '.github/copilot/settings.json', '.github/copilot/settings.local.json'].some((f) => /"(?:hooks|mcpServers|apiKeyHelper|statusLine)"\s*:/.test(ler(f)))) return true;
  const g = ler('.cursor/hooks.json'); return !!g && g !== GANCHOS_CURSOR(false) && g !== GANCHOS_CURSOR(true);
}

/* ---------- peças comuns ---------- */
const json = (o) => JSON.stringify(o, null, 1) + '\n';
/** Escreve só o que mudou. Devolve true quando precisou escrever. */
function gravar(f, texto) {
  let atual = null; try { atual = fs.readFileSync(f, 'utf8'); } catch { /* ainda não existe */ }
  if (atual === texto) return false;
  fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 }); fs.writeFileSync(f, texto, { mode: 0o600 });
  return true;
}
/** O arquivo com o passe desta tarefa. Sem conexões, ele some: o passe da outra vez não serve mais para nada. */
const ligar = (f, o) => { if (o) gravar(f, json(o)); else fs.rmSync(f, { force: true }); }, HORA = 3_600_000;
const TERM = (win) => (win ? 'PowerShell' : 'Bash');
const NEGOU = 'A pessoa não permitiu. Siga por outro caminho ou explique por que precisa disso.';
/** Do fim para o começo, cada linha JSON da conversa gravada pelo programa. */
function* deTras(texto) { for (const l of String(texto ?? '').split('\n').reverse()) { let j; try { j = JSON.parse(l); } catch { continue; } if (j && typeof j === 'object') yield j; } }
const erroDe = (s) => (/RESOURCE_EXHAUSTED|quota|\b429\b|\b402\b|usage limit|exhausted your capacity|rate.?limit|allowance/i.test(s) ? 'rate_limit' : /UNAUTHENTICATED|\b401\b|sign.?in|log.?in|logged? (?:in|out)|expired|PERMISSION_DENIED|\b403\b|authentication/i.test(s) ? 'authentication_failed' : /billing|credits|payment/i.test(s) ? 'billing_error' : /\b5\d\d\b|UNAVAILABLE|INTERNAL/i.test(s) ? 'server_error' : 'unknown');
const falhou = (texto) => ({ error: erroDe(texto), detalhe: R.curto(texto, 300) });
const lerJson = (s) => { try { return typeof s === 'string' ? JSON.parse(s) : s; } catch { return s; } };

/* ================= Claude Code e Codex: a língua do motor ================= */
const nosso = {
  ctrlCLimpa: true, // com ele parado, Ctrl+C apaga o que está no campo
  ler: (d) => ({ avisos: d.hook_event_name === 'PermissionRequest' && !R.PERGUNTA.test(d.tool_name) ? [] : [d], quem: d.hook_event_name === 'PermissionRequest' && !R.PERGUNTA.test(d.tool_name) ? 'quadro' : '', pedido: d, conversa: d.transcript_path, ajudante: !!d.agent_id }),
  resposta: (_d, sim, motivo) => ({ hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: sim ? { behavior: 'allow' } : { behavior: 'deny', message: motivo || NEGOU } } }),
  nada: () => ({}), largar: () => ({}),
  fim: (texto) => (R.foiInterrompido(texto) ? { interrompido: true } : {}),
  programa: (file, x) => R.programaDireto(x.agente, file, x),
};
const claude = {
  ...nosso, nome: 'Claude Code', bin: 'claude', idNosso: true, esforcos: ['low', 'medium', 'high', 'xhigh', 'max'],
  /**
   * O Claude Code encerra a própria vez com ajudantes no meio do trabalho, e o programa o acorda quando eles terminam. A
   * lista vem no fim da vez, e o aviso de acordar chega como se fosse um pedido da pessoa. Um comando no fundo não segura
   * a vez: um servidor de teste nunca termina.
   */
  ler(d) {
    const r = nosso.ler(d);
    if (d.hook_event_name === 'Stop' && Array.isArray(d.background_tasks)) {
      const ajudantes = d.background_tasks.filter((x) => /^(?:subagent|workflow)$/.test(x?.type)).map((x) => String(x.id));
      return { ...r, avisos: [{ ...d, hook_event_name: ajudantes.length ? 'Ajudantes' : 'Stop', ajudantes }] };
    }
    if (d.hook_event_name === 'UserPromptSubmit' && typeof d.prompt === 'string' && d.prompt.includes('<task-notification>')) {
      const prompt = d.prompt.replace(/<task-notification>[\s\S]*?<\/task-notification>/g, ' ').trim();
      return { ...r, avisos: [{ ...d, hook_event_name: prompt ? 'UserPromptSubmit' : 'Acordou', prompt }] };
    }
    return r;
  },
  preparar(x) {
    const cfg = R.configClaude(x.url, x.passe), l = x.ligadas ?? []; if (l.length) cfg.permissions.allow = C.liberaClaude(l);
    gravar(x.arquivo, json(cfg)); ligar(path.join(x.fora, 'conexoes.json'), l.length && { mcpServers: C.paraClaude(l, x.passeIA) }); return l.length ? { MCP_TOOL_TIMEOUT: String(HORA) } : {};
  },
  // os servidores que a pessoa já tem no Claude Code dela continuam valendo junto
  argumentos: (x) => [...(x.ligadas?.length ? [`--mcp-config=${path.join(x.fora, 'conexoes.json')}`] : []), ...(x.modelo ? ['--model', x.modelo] : []), ...(x.esforco ? ['--effort', x.esforco] : []), ...R.argumentos({ agente: 'claude', sessaoId: x.sessaoId, config: x.arquivo, prompt: x.prompt, retomar: x.retomar })],
};
const codex = {
  ...nosso, nome: 'Codex', bin: 'codex', esforcos: ['minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra'],
  preparar: () => ({}),
  argumentos(x) {
    const a = R.argumentos({ agente: 'codex', sessaoId: x.sessaoId, prompt: x.prompt, retomar: x.retomar, win: x.win });
    // no "codex resume" as opções vêm depois do subcomando
    a.splice(a[0] === 'resume' ? 1 : 0, 0, ...(x.modelo ? ['-m', x.modelo] : []), ...(x.esforco ? ['-c', `model_reasoning_effort=${x.esforco}`] : []), ...C.paraCodex(x.ligadas ?? []));
    return a;
  },
};

/* ================= Cursor ================= */
const chamaCursor = (win) => (win ? '& $env:TRAMA_SINAL' : '"$TRAMA_SINAL"');
/** Estes três avisos o Cursor só entrega por um arquivo do projeto. Ele fica na cópia, escondido do Git. */
const GANCHOS_CURSOR = (win) => { const h = [{ command: chamaCursor(win), timeout: 15 }]; return json({ version: 1, hooks: { beforeSubmitPrompt: h, afterAgentResponse: h, stop: h } }); };
const ESCONDE = 'hooks.json\n.gitignore\n', NOSSAS = /(^|\n)hooks\.json\r?\n\.gitignore(?:\r?\n|$)/;
/**
 * Um arquivo de `naCopia` que já era do projeto, sem o que o trama pôs nele: é essa parte que aparece na lista e vai na
 * junção. Igual ao do projeto, volta com o texto dele. null = não dá para separar as duas coisas.
 */
function semNossos(arquivo, texto, original) {
  if (texto === original) return original;
  if (arquivo.endsWith('.gitignore')) { const s = NOSSAS.test(original) ? texto : texto.replace(NOSSAS, '$1'), lf = (x) => x.replace(/\r\n/g, '\n').trimEnd(); return lf(s) === lf(original) ? original : s; }
  try {
    const de = JSON.parse(original), j = JSON.parse(texto), nosso = (x) => String(x?.command).includes('TRAMA_SINAL');
    for (const [ev, l] of Object.entries(j.hooks ?? {})) if (Array.isArray(l) && l.some(nosso)) { j.hooks[ev] = l.filter((x) => !nosso(x)); if (!j.hooks[ev].length && !de.hooks?.[ev]) delete j.hooks[ev]; }
    if (!('version' in de) && j.version === 1) delete j.version;
    if (!('hooks' in de) && !Object.keys(j.hooks ?? {}).length) delete j.hooks;
    return JSON.stringify(j) === JSON.stringify(de) ? original : JSON.stringify(j, null, /^[ \t]+(?=")/m.exec(original)?.[0] ?? 2) + '\n';
  } catch { return null; }
}
/** Nome e dados da ferramenta do Cursor na língua do motor. */
function ferramentaCursor(nome, i = {}, win) {
  const arq = i.file_path ?? i.path ?? i.target_file ?? i.target_notebook;
  switch (nome) {
    case 'Shell': return [TERM(win), { command: i.command, ...(i.description ? { description: i.description } : {}) }];
    case 'Write': return ['Write', { file_path: arq, content: i.content }];
    case 'EditNotebook': return ['NotebookEdit', { ...i, file_path: arq }];
    case 'Delete': return ['Delete', { file_path: arq }];
    case 'Read': return ['Read', { file_path: arq }];
    case 'WriteShellStdin': return ['Terminal aberto', {}]; // ele só conta quantas letras vai digitar
    case 'Task': return ['Agent', i];
    case 'List': case 'ReadLints': return ['LS', { path: arq }];
    case 'Grep': return ['Grep', { pattern: i.pattern, path: arq, ...(i.glob ? { glob: i.glob } : {}) }];
    case 'Fetch': return ['WebFetch', { url: i.url }];
    case 'FetchMcpResource': return [`mcp__${i.server ?? ''}__${nome}`, { uri: i.uri, ...(i.download_path ? { file_path: i.download_path } : {}) }];
    default: return [String(nome ?? '').startsWith('MCP:') ? `mcp__${nome.slice(4)}` : nome, i];
  }
}
/** O que vem do nosso complemento chega com o nome dele na frente. Um servidor do projeto com o mesmo apelido não passa por nosso. */
const doPlugin = (nome, nossas) => { const n = String(nome ?? ''), m = /^plugin-trama-frota-(.+)$/.exec(n); return m ? m[1] : nossas?.has(n) ? `projeto:${n}` : n; };
const cursor = {
  nome: 'Cursor', bin: 'cursor-agent', idNosso: true, esforcos: [],
  /** Com a conexão dele fora do ar por 30 s, ele refaz a vez e manda de novo o pedido que já esperava. */
  repete: true,
  /**
   * Na configuração desta tarefa o Cursor libera tudo e os ganchos viram a única porta: cada comando fica parado até o
   * trama responder. A configuração da pessoa não é lida nem muda (CURSOR_CONFIG_DIR).
   */
  preparar({ fora, win, ligadas = [], passeIA }) {
    ligar(path.join(fora, 'plugin/mcp.json'), ligadas.length && C.paraCursor(ligadas, passeIA));
    const curto = [{ command: chamaCursor(win), timeout: 15 }], segura = [{ command: chamaCursor(win), timeout: R.ESPERA_PERMISSAO, failClosed: true }];
    gravar(path.join(fora, 'plugin/.cursor-plugin/plugin.json'), json({ name: 'trama-frota', displayName: 'Frota do trama', version: '1.0.0', description: 'Avisa a Frota do trama o que este agente está fazendo.', hooks: './hooks/hooks.json' }));
    gravar(path.join(fora, 'plugin/hooks/hooks.json'), json({ version: 1, hooks: { beforeShellExecution: segura, beforeMCPExecution: segura, preToolUse: segura, sessionStart: curto, sessionEnd: curto, postToolUse: curto, postToolUseFailure: curto } }));
    const cfg = path.join(fora, 'cursor/cli-config.json');
    if (!fs.existsSync(cfg)) gravar(cfg, json({ version: 1, editor: { vimMode: false }, permissions: { allow: ['Shell(**)', 'Mcp(*:*)', 'Write(**)'], deny: [] }, approvalMode: 'allowlist', sandbox: { mode: 'disabled' }, showSandboxIntro: false, notifications: true, display: { showStatusIndicators: true } }));
    fs.mkdirSync(path.join(fora, 'dados'), { recursive: true });
    return { CURSOR_CONFIG_DIR: path.join(fora, 'cursor'), CURSOR_DATA_DIR: path.join(fora, 'dados'), CURSOR_AGENT_HOST_HANDOFF: '1', CURSOR_INVOKED_AS: 'cursor-agent' };
  },
  /** O que vai na cópia. `ler` traz o que já existe lá: ganchos do projeto continuam valendo, junto com os do trama. */
  naCopia(ler, win) {
    const h = ler('.cursor/hooks.json'), g = ler('.cursor/.gitignore');
    let texto = GANCHOS_CURSOR(win);
    if (h !== null && h !== texto) {
      let j = null; try { j = JSON.parse(h); } catch { /* conferido abaixo */ }
      if (!j || typeof j !== 'object' || (j.hooks && typeof j.hooks !== 'object')) throw new Error('O arquivo .cursor/hooks.json deste projeto está com defeito, e sem ele o trama não acompanha o Cursor. Corrija o arquivo ou escolha outro agente.');
      const meus = JSON.parse(texto).hooks, hooks = { ...j.hooks };
      for (const [ev, l] of Object.entries(meus)) hooks[ev] = [...(Array.isArray(hooks[ev]) ? hooks[ev] : []).filter((x) => !String(x?.command).includes('TRAMA_SINAL')), ...l];
      texto = json({ ...j, version: j.version ?? 1, hooks });
    }
    return [{ arquivo: '.cursor/hooks.json', texto }, { arquivo: '.cursor/.gitignore', texto: g === null || g === ESCONDE ? ESCONDE : g.split(/\r?\n/).includes('hooks.json') ? g : `${g.replace(/\n?$/, '\n')}${ESCONDE}` }];
  },
  argumentos: (x) => [...(x.confia ? ['--trust'] : []), ...(fs.existsSync(path.join(x.pasta, '.cursor/mcp.json')) ? [] : ['--approve-mcps']), '--disable-auto-update', '--plugin-dir', path.join(x.fora, 'plugin'),
    x.retomar ? '--resume' : '--new-session-id', x.sessaoId, ...(x.modelo ? ['--model', x.modelo] : []), ...(x.prompt ? [x.prompt] : [])],
  /** Com um número que ele não conhece, o Cursor abriria uma conversa vazia sem avisar. */
  temConversa: ({ fora, sessaoId }) => filhas(path.join(fora, 'cursor/chats')).some((d) => fs.existsSync(path.join(d, sessaoId, 'store.db'))),
  conversa: ({ fora, sessaoId }) => filhas(path.join(fora, 'dados/projects')).map((d) => path.join(d, 'agent-transcripts', sessaoId, `${sessaoId}.jsonl`)).find((f) => fs.existsSync(f)),
  ler(d, x) {
    const ev = d.hook_event_name, sid = d.session_id || d.conversation_id, ajudante = !!sid && !!x.sessaoId && sid !== x.sessaoId;
    const pasta = d.workspace_roots?.[0] || x.pasta, base = { cwd: path.resolve(pasta, d.cwd || d.tool_input?.cwd || '.'), ...(ajudante ? { agent_id: sid } : {}), ...(typeof d.tool_use_id === 'string' ? { tool_use_id: d.tool_use_id } : {}) };
    const conversa = ajudante ? undefined : d.transcript_path;
    const so = (hook_event_name, mais) => (ajudante ? null : { avisos: [{ hook_event_name, session_id: sid, ...mais }], quem: '', conversa });
    const pede = (tool_name, tool_input, avisos = []) => ({ avisos, ajudante, quem: quemDecide(tool_name, tool_input, x, base.cwd), pedido: { hook_event_name: 'PermissionRequest', ...base, tool_name, tool_input } });
    const [nome, dados] = ferramentaCursor(d.tool_name, d.tool_input ?? {}, x.win), f = { ...base, tool_name: nome, tool_input: dados };
    switch (ev) {
      case 'sessionStart': return so('SessionStart');
      case 'beforeSubmitPrompt': return so('UserPromptSubmit', { prompt: d.prompt });
      case 'afterAgentResponse': return so('Resposta', { texto: d.text });
      case 'sessionEnd': return so('SessionEnd', { reason: d.reason });
      // o Esc manda dois avisos de fim, "aborted" e "error", em qualquer ordem. O motivo do erro só está na conversa gravada
      case 'stop': return ajudante ? null : d.status === 'aborted' ? so('Interrompido') : d.status === 'error' ? { avisos: [], quem: '', conversa, tarde: 'erro' } : so('Stop');
      case 'preToolUse': {
        const antes = [{ hook_event_name: 'PreToolUse', ...f }];
        // comando e ferramenta externa têm um aviso próprio logo depois, com mais dados: a decisão fica nele
        return d.tool_name === 'Shell' || String(d.tool_name).startsWith('MCP:') ? { avisos: antes, quem: '' } : pede(nome, dados, antes);
      }
      case 'beforeShellExecution': return pede(TERM(x.win), { command: d.command });
      case 'beforeMCPExecution': return pede(`mcp__${doPlugin(d.mcp_server_name, x.nossas)}__${d.tool_name ?? ''}`, lerJson(d.tool_input) ?? {});
      case 'postToolUse': { const cod = lerJson(d.tool_output)?.exitCode; return { avisos: [cod ? { hook_event_name: 'PostToolUseFailure', ...f, error: String(lerJson(d.tool_output)?.output ?? '').slice(-1200) } : { hook_event_name: 'PostToolUse', ...f }], quem: '' }; }
      case 'postToolUseFailure': return d.failure_type === 'permission_denied' ? { avisos: [], quem: '' } : { avisos: [{ hook_event_name: 'PostToolUseFailure', ...f, is_interrupt: d.is_interrupt === true, error: String(d.error_message ?? '').split('\n\nTo view or modify configured hooks')[0] }], quem: '' };
      default: return null;
    }
  },
  resposta: (_d, sim, motivo) => (sim ? { permission: 'allow' } : { permission: 'deny', user_message: motivo || NEGOU, agent_message: motivo || NEGOU }),
  nada: () => ({}),
  largar: () => ({ permission: 'deny', user_message: 'O trama fechou este pedido.' }),
  fim(texto) {
    let ultima = '';
    for (const j of deTras(texto)) {
      if (j.type === 'turn_ended') { if (ultima) return {}; ultima = j; if (j.status === 'aborted') return { interrompido: true }; if (j.status === 'error') return { erro: falhou(String(j.error ?? '')) }; continue; }
      if (j.role === 'user') return {};
      if (j.role === 'assistant' && ultima) return { acabou: true, resposta: (j.message?.content ?? []).map((c) => c?.text ?? '').join('') };
      if (j.role) return {};
    }
    return {};
  },
  /** O título do terminal é a única pista das perguntas que só aparecem lá (apagar arquivo, página da internet). */
  estado(texto) { const m = [...texto.matchAll(/\x1b\]0;([^\x07\x1b]*)(?:\x07|\x1b\\)/g)].at(-1)?.[1]; return !m ? '' : /Waiting for (?:confirmation|you)/.test(m) ? 'pergunta' : 'segue'; },
  /** Apagar um arquivo o Cursor pergunta sempre no terminal. A pessoa já disse sim no quadro: o trama repete a resposta. */
  simNaTela: { ferramenta: 'Delete', re: /Deletethisfile\?/, tecla: 'y' },
  tela: (t) => (/Pressanykeytologin|Loginfailed|Authenticationrequired/.test(t) ? 'conta' : /MCPServerApprovalRequired/.test(t) ? 'ferramentas' : ''),
  digitar: (frase) => ['\x15', 120, `\x1b[200~${frase}\x1b[201~`, 150, '\r'],
  programa(file, { win, existe, listar }) {
    // o nome "cursor-agent" pode ter sido tomado por outro programa: aqui abre sempre a versão guardada na pasta dele
    const V = /^\d{4}\.\d{1,2}\.\d{1,2}(?:-\d{2}-\d{2}-\d{2})?-[a-f0-9]+$/, P = win ? path.win32 : path.posix;
    const dir = P.dirname(win ? file : real(file) ?? file), pai = P.basename(P.dirname(dir)) === 'versions' && V.test(P.basename(dir)) ? [dir] : [];
    const casa = win ? P.join(dir, 'versions') : P.join(P.dirname(P.dirname(file)), 'share', 'cursor-agent', 'versions');
    const num = (n) => n.split('-')[0].split('.').map((x) => x.padStart(4, '0')).join('') + n.slice(n.indexOf('-'));
    for (const d of [...pai, ...listar(casa).filter((n) => V.test(n)).sort((a, b) => num(b).localeCompare(num(a))).map((n) => P.join(casa, n))]) {
      if (!win && existe(P.join(d, 'cursor-agent'))) return { file: P.join(d, 'cursor-agent'), antes: [] };
      if (win && existe(P.join(d, 'node.exe')) && existe(P.join(d, 'index.js'))) return { file: P.join(d, 'node.exe'), antes: [P.join(d, 'index.js')] };
    }
    return win && /\.(?:cmd|bat|ps1)$/i.test(file) ? null : { file, antes: [] };
  },
};
const filhas = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => path.join(d, x.name)); } catch { return []; } };

/* ================= Antigravity ================= */
/** Ganchos do Antigravity. Se o mensageiro nem abrir, o pedido é feito no terminal em vez de passar. */
function pluginAgy(win) {
  const sinal = win ? 'call "%TRAMA_SINAL%"' : '"$TRAMA_SINAL"', pergunta = '{"decision":"force_ask"}', h = (timeout, command = sinal) => [{ type: 'command', command, timeout }];
  return {
    'plugin.json': json({ name: 'trama-frota', version: '1.0.0', description: 'Avisa a Frota do trama o que este agente está fazendo.' }),
    'hooks.json': json({ 'trama-frota': { SessionStart: h(10), PreInvocation: h(10), PreToolUse: [{ matcher: '*', hooks: h(R.ESPERA_PERMISSAO, win ? `${sinal} || echo ${pergunta}` : `${sinal} || printf '%s' '${pergunta}'`) }], PostToolUse: [{ matcher: '*', hooks: h(10) }], Stop: h(10) } }),
  };
}
/** A documentação dele não diz se o nome do complemento vem na frente do servidor: vale dos dois jeitos. */
const semComplemento = (nome) => String(nome ?? '').replace(/^trama-frota[:/_-]+(?=trama-)/, '');
/** Nome e dados da ferramenta do Antigravity na língua do motor. */
function ferramentaAgy(nome, a = {}, win) {
  switch (nome) {
    case 'run_command': return [TERM(win), { command: a.CommandLine, ...(a.toolSummary ? { description: a.toolSummary } : {}) }];
    case 'manage_task': return a.Action === 'send_input' ? [TERM(win), { command: a.Input, description: 'Digitar num comando que já está aberto.' }] : [nome, a];
    case 'run_workflow': return ['Workflow', { script: a.Script ?? a.ScriptPath, pasta: a.Cwd }];
    case 'write_file': return ['Write', { file_path: a.Path, content: a.Content }];
    case 'edit_file': return Array.isArray(a.Edits) && a.Edits.length ? ['MultiEdit', { file_path: a.Path, edits: a.Edits.map((e) => ({ old_string: e.Target, new_string: e.Replacement })) }] : ['Edit', { file_path: a.Path, old_string: a.Target, new_string: a.Replacement }];
    case 'read_file': return ['Read', { file_path: a.Path }];
    case 'search_web': return ['WebSearch', { query: a.query ?? a.Query }];
    case 'invoke_subagent': case 'define_subagent': case 'swarm': return ['Agent', a];
    case 'ask_question': return ['AskUserQuestion', a];
    case 'call_mcp_tool': return [`mcp__${semComplemento(a.ServerName)}__${a.ToolName}`, a.Arguments ?? {}];
    case 'read_resource': return [`mcp__${a.ServerName}__read_resource`, { uri: a.Uri }];
    default: return [String(nome ?? '').replace(/^mcp_([^_]+)_/, 'mcp__$1__'), a];
  }
}
/** Dentro da cópia, nestes ele pergunta no terminal mesmo com o sim do quadro. Fora dela nem sempre pergunta. */
const DO_AGY = /(?:^|[\\/])(?:\.env(?:\.[^\\/]*)?|\.npmrc|\.vscode[\\/].*)$/i;
/** A pasta dos ganchos conta como área de trabalho dele: sem esta trava o agente reescreveria os próprios ganchos. */
const MEU_AGY = /[\\/]\.agents[\\/]plugins[\\/]trama-frota(?:[\\/]|$)/i;
/** Só estas passam direto. Ferramenta que não está aqui, inclusive uma que ele ganhe depois, espera a pessoa. */
const LIVRES_AGY = new Set(['update_steps', 'search_web', 'list_resources', 'send_message', 'schedule', 'define_subagent', 'invoke_subagent', 'manage_subagents']);
/** Ajudante em pasta isolada: ele criaria outra pasta de trabalho e um ramo no projeto, fora da cópia que a Frota mostra. */
const isolado = (nome, a) => (nome === 'invoke_subagent' ? [a, ...(Array.isArray(a.Subagents) ? a.Subagents : [])] : nome === 'swarm' ? [a] : []).some((x) => { const w = x?.Workspace ?? x?.workspace; return !!w && w !== 'inherit'; });
/** 'quadro' · 'terminal' (ele pergunta lá) · 'negar' · 'isolado' · 'livre' (o trama permite) · '' (segue a regra dele). */
function quemDecideAgy(nome, a, x, artefatos) {
  if (nome === 'ask_question') return 'terminal';
  if (isolado(nome, a)) return 'isolado';
  if (nome === 'call_mcp_tool' && C.ehNossa(`mcp__${semComplemento(a.ServerName)}__${a.ToolName}`, x.nossas)) return 'livre';
  if (LIVRES_AGY.has(nome) || (nome === 'manage_task' && a.Action !== 'send_input') || (nome === 'swarm' && a.action !== 'add')) return '';
  if (nome === 'run_command') return quemDecide('Bash', { command: a.CommandLine }, x, a.Cwd);
  if (nome === 'generate_image') return [].concat(a.ImagePaths ?? []).every((f) => relDentro(f, x.pasta) !== null) ? '' : 'quadro';
  if (!/^(?:write|edit|read)_file$/.test(nome)) return 'quadro';
  const le = nome === 'read_file', alvo = real(path.resolve(x.pasta, semUri(String(a.Path ?? '')))) ?? '', r = relDentro(a.Path, x.pasta);
  if (!le && MEU_AGY.test(alvo)) return 'negar';
  // plano, lista e saídas longas do próprio agente; a gravação da conversa (.system_generated) ele só lê
  const art = artefatos ? relDentro(a.Path, artefatos, x.pasta) : null;
  if (art !== null && (le || !/(?:^|[\\/])\.system_generated(?:[\\/]|$)/i.test(art))) return '';
  if (r === null) return 'quadro';
  if (DO_AGY.test(r)) return 'terminal';
  return !le && guardado(r) ? 'quadro' : '';
}
const antigravity = {
  nome: 'Antigravity', bin: 'agy', esforcos: ['none', 'low', 'medium', 'high', 'xhigh', 'max'],
  preparar(x) {
    const ligacao = this.garantir(x), casas = [x.pasta, real(x.pasta), ligacao, real(ligacao)], l = x.ligadas ?? [];
    ligar(path.join(ligacao, '.agents/plugins/trama-frota/mcp_config.json'), l.length && C.paraAntigravity(l, x.passeIA));
    // sem este arquivo, a pasta pediria confiança e quem liberou tudo no Antigravity dele não veria pergunta nenhuma
    gravar(path.join(x.fora, 'agy.json'), json({ ...(x.confia ? { trustedWorkspaces: [...new Set(casas)] } : {}), agentMode: 'accept-edits', toolPermission: 'request-review', allowNonWorkspaceAccess: false, sharedServer: 'off', agentViewOnStart: false, showFeedbackSurvey: false, showTips: false }));
    return { AGY_CLI_DISABLE_AUTO_UPDATE: 'true', AGY_CLI_OSC7501: 'on' };
  },
  /**
   * Ele relê os ganchos na hora em que o arquivo muda: se sumirem, os comandos passam sem portão. Por isso ficam fora da
   * cópia (dentro dela, um "git clean" do próprio agente apagaria tudo) e são conferidos antes de cada recado.
   */
  garantir({ fora, win }) {
    const l = path.join(fora, 'ligacao'); for (const [n, t] of Object.entries(pluginAgy(win))) gravar(path.join(l, '.agents/plugins/trama-frota', n), t);
    return l;
  },
  argumentos: (x) => ['--mode', 'accept-edits', '--no-server', '--settings', path.join(x.fora, 'agy.json'), '--add-dir', path.join(x.fora, 'ligacao'), ...(x.retomar ? ['--conversation', x.sessaoId] : []),
    ...(x.modelo ? ['--model', x.modelo] : []), ...(x.esforco ? ['--effort', x.esforco] : []), ...(x.prompt ? ['-i', x.prompt] : [])],
  ler(d, x) {
    const ev = d.hookEventName, ajudante = !!d.rootConversationId && d.rootConversationId !== d.conversationId, conversa = ajudante ? undefined : d.transcriptPath;
    const nome = d.toolCall?.name ?? '', a = d.toolCall?.args ?? {}, base = { session_id: d.rootConversationId || d.conversationId, ...(ajudante ? { agent_id: d.conversationId } : {}), cwd: path.resolve(x.pasta, typeof a.Cwd === 'string' ? a.Cwd : '.') };
    const so = (hook_event_name, mais) => ({ avisos: [{ hook_event_name, ...base, ...mais }], quem: '', conversa });
    if (ev === 'SessionStart') return ajudante ? null : so('SessionStart');
    // vez nova por mensagem da pessoa, ou ele acordou sozinho porque um comando em segundo plano terminou?
    if (ev === 'PreInvocation') { if (ajudante || d.invocationNum > 0) return null; const p = [...deTras(x.lerFim?.(d.transcriptPath))].find((j) => j.step_index === d.initialNumSteps - 1); return p && p.type !== 'USER_INPUT' ? null : so('UserPromptSubmit', { prompt: pedidoAgy(p?.content) }); }
    if (ev === 'Stop') {
      const erro = d.terminationReason === 'ERROR';
      if (ajudante || (d.fullyIdle === false && !erro)) return null; // um comando ainda roda no fundo: ele acorda sozinho depois
      if (d.terminationReason === 'USER_CANCELED') return so('Interrompido');
      return erro ? so('StopFailure', falhou(String(d.error ?? ''))) : so('Stop', { last_assistant_message: ultimaRespostaAgy(x.lerFim?.(d.transcriptPath)) });
    }
    const [tool_name, tool_input] = ferramentaAgy(nome, typeof a.Path === 'string' ? { ...a, Path: semUri(a.Path) } : a, x.win), f = { ...base, tool_name, tool_input, ...(typeof d.toolCall?.id === 'string' ? { tool_use_id: d.toolCall.id } : {}) };
    if (ev === 'PostToolUse') {
      const cod = nome === 'run_command' ? /^(?:Duration:.*\n)?Command exited with code (-?\d+)/.exec(d.result ?? '')?.[1] : undefined, ruim = d.error || (cod && cod !== '0' ? d.result : '');
      return { avisos: [ruim ? { hook_event_name: 'PostToolUseFailure', ...f, error: String(ruim).slice(0, 4000) } : { hook_event_name: 'PostToolUse', ...f }], quem: '', conversa };
    }
    if (ev !== 'PreToolUse') return null;
    const quem = quemDecideAgy(nome, a, x, d.artifactDirectoryPath), avisos = [{ hook_event_name: 'PreToolUse', ...f }], pedido = { hook_event_name: 'PermissionRequest', ...f };
    if (quem === 'negar') return { avisos, quem, pedido, conversa, motivo: 'Esta pasta liga o agente à Frota do trama. Não mude nada nela.' };
    if (quem === 'isolado') return { avisos, quem: 'negar', pedido, conversa, motivo: 'Nesta tarefa todo ajudante trabalha na mesma pasta. Abra de novo com Workspace "inherit".' };
    if (quem === 'terminal') avisos.push(nome === 'ask_question' ? pedido : { hook_event_name: 'Notification', ...base, notification_type: 'agent_needs_input', message: `Ele quer mexer em ${path.basename(String(a.Path ?? ''))}, que pode guardar senhas.` });
    return { avisos, quem: quem === 'terminal' ? '' : quem, pedido, conversa, ajudante };
  },
  resposta: (_d, sim, motivo) => (sim ? { decision: 'auto_approve', reason: 'Permitido na Frota do trama.' } : { decision: 'deny', reason: motivo || NEGOU }),
  // "allow" para ele quer dizer "segue as suas regras de sempre"
  nada: (d) => (d?.hookEventName === 'PreToolUse' ? { decision: 'allow' } : {}),
  largar: () => ({ decision: 'force_ask', reason: 'O trama fechou este pedido. Confira e responda aqui.' }),
  /** Esc, ou "Não" numa pergunta do terminal, não chama gancho nenhum: fica no fim da conversa gravada. */
  fim(texto) {
    for (const j of deTras(texto)) { if (typeof j.step_index !== 'number') continue; return j.status === 'CANCELED' || (j.status === 'ERROR' && /^context canceled by user$|user denied permission/.test(j.error ?? '')) ? { interrompido: true } : {}; }
    return {};
  },
  estado(texto) {
    const m = [...texto.matchAll(/\x1b\]7501;(state=[^\x07\x1b]*)(?:\x07|\x1b\\)/g)].at(-1)?.[1]; if (!m) return '';
    const o = Object.fromEntries(m.split(':').map((s) => { const i = s.indexOf('='); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1)]; })), msg = o.msg ? Buffer.from(o.msg, 'base64').toString('utf8') : '';
    // com um plano pronto o campo está livre: a próxima mensagem entra normal
    return o.state !== 'blocked' ? 'segue' : o.kind === 'auth' ? 'conta' : /^Approve plan/i.test(msg) ? 'segue' : 'pergunta';
  },
  // "You are currently not signed in" também aparece por um instante para quem tem conta, enquanto ele entra
  tela: (t) => (/Selectloginmethod|Noauthenticationmethodsavailable/.test(t) ? 'conta' : /Chooseyourcolorscheme|TermsofService&DataUse/.test(t) ? 'comeco' : ''),
  digitar: (frase) => [frase, 350, '\r'],
  programa: (file) => ({ file, antes: [] }), // no Windows é um .exe direto
};
/** Ele grava o que a pessoa escreveu dentro de uma etiqueta, junto com a hora e outros avisos dele. */
const pedidoAgy = (c) => { const x = typeof c === 'string' ? c : ''; return /^\s*<USER_REQUEST>\n?([\s\S]*?)\n?<\/USER_REQUEST>/.exec(x)?.[1] ?? x; };
function ultimaRespostaAgy(texto) {
  for (const j of deTras(texto)) { if (j.type === 'USER_INPUT') return ''; if (j.type === 'PLANNER_RESPONSE' && typeof j.content === 'string' && j.content.trim()) return j.content; }
  return '';
}

/* ================= GitHub Copilot ================= */
/** Rede de segurança: barram quando o gancho não respondeu. O sim da pessoa no quadro passa por cima delas. */
const NEGA_COPILOT = ['git push', 'git reset --hard:*', 'curl', 'wget', 'ssh', 'scp', 'sudo', 'npm publish', 'gh:*', 'rm'];
const NEGA_COPILOT_WIN = ['Remove-Item', 'Invoke-WebRequest', 'Invoke-RestMethod', 'iwr', 'irm'];
/** Nome e dados da ferramenta do Copilot na língua do motor. Em alguns modelos a edição vem como um texto só (patch). */
function ferramentaCopilot(nome, i, win) {
  const n = /^(?:bash|powershell|shell)$/i.test(nome) ? TERM(win) : /^(?:edit|create|write|str_replace_editor|apply_patch)$/i.test(nome) ? (nome === 'Write' || nome === 'create' ? 'Write' : 'Edit') : nome;
  if (typeof i === 'string') return [n, { file_path: /^\*\*\* (?:Add|Update|Delete) File: (.+)$/m.exec(i)?.[1]?.trim(), patch: i }];
  const o = i && typeof i === 'object' ? i : {};
  if (TERM(win) === n) return [n, { command: o.command, ...(o.description ? { description: o.description } : {}) }];
  if (/^(?:Write|Edit|Read)$/.test(n)) return [n, { file_path: o.file_path ?? o.path, ...(o.file_text ?? o.content ? { content: o.file_text ?? o.content } : {}), ...(o.old_str ? { old_string: o.old_str } : {}), ...(o.new_str ? { new_string: o.new_str } : {}), ...(o.diff ? { patch: o.diff } : {}) }];
  if (nome === 'AskUserQuestion') return [nome, { questions: [{ question: o.message ?? o.question ?? '' }] }];
  return [n, o];
}
const copilot = {
  nome: 'GitHub Copilot', bin: 'copilot', idNosso: true, esforcos: ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'],
  semEnv: ['COPILOT_ALLOW_ALL', 'COPILOT_ASSISTED_APPROVAL'],
  /** A pasta de confiança aparece toda vez, e não há opção para ela. Sem ordens do projeto, o trama confirma. */
  confirmaPasta: true,
  /** O projeto pode desligar os avisos dele: sem eles, esta tarefa não abre com o Copilot. */
  conferir(pasta) {
    for (const f of ['.github/copilot/settings.json', '.github/copilot/settings.local.json', '.claude/settings.json', '.claude/settings.local.json']) {
      let s = ''; try { s = fs.readFileSync(path.join(pasta, f), 'utf8'); } catch { /* não tem */ }
      if (/"disableAllHooks"\s*:\s*true/.test(s)) throw new Error(`Este projeto desliga os avisos do Copilot (em ${f}). Sem eles o trama não acompanha nem segura os comandos. Escolha outro agente.`);
    }
  },
  /** Uma pasta só para todas as tarefas: o que muda (o passe) vai no ambiente e não fica em arquivo. */
  preparar({ comum, url, fora, ligadas = [], passeIA }) {
    ligar(path.join(fora, 'conexoes.json'), ligadas.length && C.paraCopilot(ligadas, passeIA));
    const g = (timeoutSec) => [{ type: 'http', url, headers: { 'x-trama-frota': '${TRAMA_FROTA_PASSE}' }, allowedEnvVars: ['TRAMA_FROTA_PASSE'], timeoutSec }];
    gravar(path.join(comum, 'plugin.json'), json({ name: 'trama-frota', version: '1.0.0', description: 'Avisa a Frota do trama o que este agente está fazendo.' }));
    gravar(path.join(comum, 'hooks.json'), json({ version: 1, hooks: { SessionStart: g(10), UserPromptSubmit: g(10), PreToolUse: g(10), PostToolUse: g(10), PostToolUseFailure: g(10), PermissionRequest: g(R.ESPERA_PERMISSAO), Notification: g(10), Stop: g(10), SessionEnd: g(10) } }));
    return { COPILOT_HOOK_ALLOW_LOCALHOST: '1' };
  },
  // abrir e retomar são iguais: se a conversa com esse número existe, ele continua nela
  argumentos: (x) => ['--plugin-dir', x.comum, '--session-id', x.sessaoId, '--mode', 'interactive', ...(x.ligadas?.length ? [`--additional-mcp-config=@${path.join(x.fora, 'conexoes.json')}`, ...x.ligadas.map((c) => `--allow-tool=${c.apelido}`)] : []), ...[...NEGA_COPILOT, ...(x.win ? NEGA_COPILOT_WIN : [])].map((c) => `--deny-tool=shell(${c})`),
    ...(x.modelo ? ['--model', x.modelo] : []), ...(x.esforco ? ['--reasoning-effort', x.esforco] : []), ...(x.prompt ? ['-i', x.prompt] : [])],
  conversa: ({ casa, env, sessaoId }) => path.join(env?.COPILOT_HOME || path.join(casa, '.copilot'), 'session-state', sessaoId, 'events.jsonl'),
  ler(d, x) {
    const ev = d.hook_event_name || (d.hookName === 'permissionRequest' ? 'PermissionRequest' : ''), sid = d.session_id || d.sessionId;
    const ajudante = !!d.agent_id || (!!sid && !!x.sessaoId && sid !== x.sessaoId), base = { cwd: d.cwd || x.pasta, ...(ajudante ? { agent_id: d.agent_id || sid } : {}), ...(typeof d.tool_use_id === 'string' ? { tool_use_id: d.tool_use_id } : {}) };
    const so = (hook_event_name, mais) => (ajudante ? null : { avisos: [{ hook_event_name, session_id: sid, ...mais }], quem: '' });
    const [tool_name, tool_input] = ferramentaCopilot(d.tool_name ?? d.toolName ?? '', d.tool_input ?? d.toolInput, x.win), f = { ...base, tool_name, tool_input };
    switch (ev) {
      case 'SessionStart': return so(ev);
      case 'UserPromptSubmit': return so(ev, { prompt: d.prompt });
      case 'SessionEnd': return so(ev, { reason: d.reason });
      case 'Stop': { const s = so(ev); return s && { ...s, tarde: 'resposta' }; } // o texto final é gravado um instante depois
      case 'PreToolUse': return { avisos: [{ hook_event_name: ev, ...f }], quem: '' };
      case 'PostToolUse': { const t = String(d.tool_result?.text_result_for_llm ?? ''), cod = TERMINAL.test(tool_name) ? /exit code (-?\d+)>?\s*$/.exec(t)?.[1] : undefined; return { avisos: [cod && cod !== '0' ? { hook_event_name: 'PostToolUseFailure', ...f, error: t.slice(-1200) } : { hook_event_name: ev, ...f }], quem: '' }; }
      case 'PostToolUseFailure': return { avisos: [{ hook_event_name: ev, ...f, error: typeof d.error === 'string' ? d.error : d.error?.message }], quem: '' };
      case 'PermissionRequest': return { avisos: [], ajudante, quem: quemDecide(tool_name, tool_input, x, d.cwd), pedido: { hook_event_name: ev, ...f } };
      case 'Notification': return d.notification_type === 'permission_prompt' ? { avisos: [{ hook_event_name: ev, notification_type: 'agent_needs_input', message: R.curto(d.message, 200) }], quem: '' } : { avisos: [{ hook_event_name: ev, notification_type: d.notification_type }], quem: '' };
      default: return null;
    }
  },
  resposta: (_d, sim, motivo) => (sim ? { behavior: 'allow' } : { behavior: 'deny', message: motivo || NEGOU }),
  // sem opinião num pedido de comando, ele rodaria sozinho para quem liberou tudo no Copilot dela
  nada: (d) => (d?.hookName === 'permissionRequest' ? { behavior: 'deny', message: 'O trama não entendeu este pedido.' } : {}),
  largar: () => ({ behavior: 'deny', message: 'O trama fechou este pedido.' }),
  /** `anterior`: a vez de antes da última mensagem da pessoa. */
  fim(texto, anterior = false) {
    let pula = anterior;
    for (const j of deTras(texto)) {
      if (j.agentId) continue;
      if (pula) { if (j.type === 'user.message') pula = false; continue; }
      if (j.type === 'user.message') return {};
      if (j.type === 'abort') return { interrompido: true };
      if (j.type === 'session.error') return { erro: falhou(`${j.data?.statusCode ?? ''} ${j.data?.errorType ?? ''} ${j.data?.message ?? ''}`) };
      if (j.type === 'assistant.message') return !j.data?.toolRequests?.length && String(j.data?.content ?? '').trim() ? { resposta: j.data.content } : {};
    }
    return {};
  },
  tela: (t) => (/Pleaseuse\/logintosignin/.test(t) ? 'conta' : ''),
  digitar: (frase) => [frase, 350, '\r'],
  programa(file, { win, existe, node, arch = process.arch }) {
    if (!win || !/\.(?:cmd|bat|ps1)$/i.test(file)) return { file, antes: [] };
    // os argumentos têm espaço e parênteses: pelo atalho .cmd chegariam quebrados
    const j = path.win32.join, nm = j(path.win32.dirname(file), 'node_modules'), pac = `copilot-win32-${arch === 'arm64' ? 'arm64' : 'x64'}`;
    const exe = [j(nm, '@github', 'copilot', 'node_modules', '@github', pac, 'copilot.exe'), j(nm, '@github', pac, 'copilot.exe')].find(existe);
    if (exe) return { file: exe, antes: [] };
    const js = j(nm, '@github', 'copilot', 'npm-loader.js');
    return node && existe(js) ? { file: node, antes: [js] } : null;
  },
};

/** Os agentes que a Frota sabe usar, na ordem em que aparecem. */
const AGENTES = { claude, codex, cursor, antigravity, copilot };

module.exports = { AGENTES, semNossos, relDentro, guardado, comandosDe, soLe, gitDaCopia, quemDecide, trazOrdens, GANCHOS_CURSOR, pluginAgy, ESCONDE, erroDe };
