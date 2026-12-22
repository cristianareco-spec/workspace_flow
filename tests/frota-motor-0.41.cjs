// Frota (0.41): o motor com Git de verdade, terminal de verdade e um agente de mentira que fala como o Claude Code
// (gancho HTTP) e como o Codex (gancho por comando, passando pelo electron/frota-sinal.cjs).
// Uso: node tests/frota-motor-0.41.cjs [parte]   (sem parte roda tudo; partes: basico, permissao, juntar, conflito, trocado, aninhado, cuidados, passos, resto)
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const { execFileSync } = require('node:child_process');
const pty = require('@lydell/node-pty');
const { criarFrota } = require('../electron/frota.cjs');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-frota-'));
const g = (dir, ...a) => execFileSync('git', ['-c', 'user.name=Ana', '-c', 'user.email=ana@exemplo.com', '-c', 'commit.gpgsign=false', ...a], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

const FALSO = path.join(__dirname, 'apoio/agente-falso.cjs');

let seq = 0;
function projetoNovo() {
  const root = path.join(T, `loja ${++seq}`); fs.mkdirSync(root);
  g(root, 'init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(root, 'package.json'), '{"scripts":{"test":"true"}}\n'); fs.writeFileSync(path.join(root, 'preco.txt'), 'um\ndois\ntres\n'); fs.writeFileSync(path.join(root, '.gitignore'), 'node_modules\n');
  // gancho do projeto que NÃO pode rodar nos commits da frota
  fs.writeFileSync(path.join(root, '.git/hooks/pre-commit'), `#!/bin/sh\ntouch "${T}/gancho-rodou"\n`, { mode: 0o755 });
  g(root, 'add', '-A'); g(root, '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'inicio');
  return root;
}
function motor(extra = {}, DATA = path.join(T, `dados ${++seq}`)) {
  const m = { DATA, sim: true, perguntas: [], log: path.join(T, `log-${seq}`), mudancas: 0 };
  fs.writeFileSync(m.log, '');
  m.f = criarFrota({
    DATA, win: false, achar: (a) => (m.sem === a ? null : process.execPath),
    env: () => ({ ...process.env, HOME: T, GIT_CONFIG_NOSYSTEM: '1', LOG_AGENTE: m.log, ...extra }),
    confirmar: async (p) => { m.perguntas.push(p); await dorme(0); return m.sim; }, aoMudar: (l) => { m.mudancas++; m.ultima = l; },
    abrir: (_c, o) => { const p = pty.spawn(o.file, [FALSO, ...o.args], { cwd: o.cwd, env: o.env, cols: 100, rows: 30 }); p.onData(o.aoTexto); p.onExit((e) => o.aoSair(e.exitCode)); return p; },
  });
  m.t = (id) => m.f.lista().find((x) => x.id === id);
  m.ate = async (id, fn, oque, ms = 9000) => { const fim = Date.now() + ms; while (Date.now() < fim) { const t = m.t(id); if (t && fn(t)) return t; await dorme(40); } erros.push(`tempo esgotado: ${oque} → ${JSON.stringify(m.t(id))}`); return m.t(id); };
  m.linhas = () => fs.readFileSync(m.log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  m.copia = (id) => JSON.parse(fs.readFileSync(path.join(DATA, 'frota.json'), 'utf8')).find((x) => x.id === id).copia;
  return m;
}
const falha = async (p, re, m) => { try { await p; erros.push('devia recusar: ' + m); } catch (e) { ok(re.test(e.message), `${m}: ${e.message}`); } };
const parado = (t) => t.atividade === 'parado';

const PARTES = {
  async basico() {
    const root = projetoNovo(), m = motor();
    const mau = 'Troque "x" & $(touch /tmp/ruim); `id`\nescrever novo/tela.txt linha 1|linha 2\nescrever preco.txt um|DOIS|tres';
    const [a, b] = await Promise.all([m.f.criar({ root, pedido: mau, agente: 'claude', modelo: 'opus', esforco: 'high' }), m.f.criar({ root, pedido: 'Outra tela\nescrever outra.txt oi', agente: 'codex' })]);
    ok(a.viva && a.base === 'main' && a.ramo !== b.ramo && !('copia' in a) && !JSON.stringify(a).includes('passe'), 'tarefa criada sem expor caminho nem passe');
    const [ta, tb] = await Promise.all([m.ate(a.id, (t) => parado(t) && t.mudou.arquivos === 2, 'claude termina com 2 arquivos'), m.ate(b.id, (t) => parado(t) && t.mudou.arquivos === 1, 'codex termina com 1 arquivo')]);
    ok(ta.mudou.mais === 3 && ta.mudou.menos === 1 && ta.resposta === 'Terminei.', 'contagem do claude ' + JSON.stringify(ta.mudou));
    ok(ta.arquivos?.length === 2 && ta.arquivos.every((x) => x.arquivo && !x.arquivo.startsWith('/')), 'nomes dos arquivos ao vivo ' + JSON.stringify(ta.arquivos));
    ok(tb.sessaoId === '01a29e00-136c-79c0-9707-a608a2e225a8', 'sessão do codex guardada');
    ok(fs.readFileSync(path.join(root, 'preco.txt'), 'utf8') === 'um\ndois\ntres\n' && !fs.existsSync(path.join(root, 'outra.txt')), 'o projeto não muda enquanto os agentes trabalham');
    ok(g(root, 'status', '--porcelain') === '', 'projeto limpo');
    const l = m.linhas(), la = l.find((x) => x.args?.includes('--settings')).args;
    ok(!la.some((x) => /[$`"&;]/.test(x)) && la.includes('--model') && la[la.indexOf('--model') + 1] === 'opus' && la[la.indexOf('--effort') + 1] === 'high', 'pedido não entra cru na linha de comando');
    await dorme(500);
    const wt = m.copia(a.id);
    ok(fs.readFileSync(path.join(wt, '.trama/pedido.md'), 'utf8').includes('`id`') && !g(wt, 'status', '--porcelain', '-uall').includes('.trama'), 'pedido completo no arquivo, fora do Git');
    const arq = await m.f.arquivos(a.id);
    ok(JSON.stringify(arq.map((x) => [x.arquivo, x.novo])) === '[["novo/tela.txt",true],["preco.txt",false]]', 'lista de arquivos ' + JSON.stringify(arq));
    ok((await m.f.diff(a.id, 'preco.txt')).includes('+DOIS') && (await m.f.diff(a.id, 'novo/tela.txt')).includes('+linha 2'), 'diff');
    await falha(m.f.diff(a.id, '../../../etc/passwd'), /não mudou/, 'diff de fora da lista');
    // recado para o agente aberto e recado depois de fechado (retoma a mesma conversa)
    await m.f.mandar(a.id, 'Ajuste $(x)\nescrever mais.txt ok');
    await m.ate(a.id, (t) => parado(t) && t.turnos === 2 && t.mudou.arquivos === 3, 'ajuste com o agente aberto');
    await m.f.parar(b.id); ok(!m.t(b.id).viva && parado(m.t(b.id)), 'parar depois de terminar continua para revisar');
    await m.f.mandar(b.id, 'escrever outra2.txt oi');
    await m.ate(b.id, (t) => parado(t) && t.mudou.arquivos === 2, 'ajuste reabre a conversa');
    const re = m.linhas().filter((x) => x.args?.[0] === 'resume'); ok(re.length === 1 && re[0].args.includes('01a29e00-136c-79c0-9707-a608a2e225a8'), 'codex retomado pela sessão');
    m.f.fechar();
  },
  async permissao() {
    const root = projetoNovo(), m = motor();
    const a = await m.f.criar({ root, pedido: 'comando npm test\ncomando npm test\ncomando git push\nescrever package.json {}\ncomando npm test\nnoterminal npm install\nescrever fim.txt x', agente: 'claude' });
    let t = await m.ate(a.id, (x) => x.permissao, 'primeiro pedido');
    ok(t.atividade === 'permissao' && t.antes === 'conferindo' && t.permissao.sempre && !t.permissao.perigo, 'pedido do teste');
    let erro = ''; try { m.f.responder(a.id, 'outro', 'sim'); } catch (e) { erro = e.message; } ok(/já foi respondido/.test(erro), 'pedido inventado recusado');
    m.f.responder(a.id, t.permissao.id, 'sempre');
    t = await m.ate(a.id, (x) => x.permissao?.texto === 'git push', 'segundo npm test passa sozinho e o push pergunta');
    ok(t.permissao.perigo && !t.permissao.sempre, 'push com aviso e sem "sempre"');
    erro = ''; try { m.f.responder(a.id, t.permissao.id, 'sempre'); } catch (e) { erro = e.message; } ok(/toda vez/.test(erro), 'perigoso não aceita "sempre"');
    m.f.responder(a.id, t.permissao.id, 'nao');
    t = await m.ate(a.id, (x) => x.permissao?.texto === 'npm test', 'package.json mudou: npm test pergunta de novo');
    m.f.responder(a.id, t.permissao.id, 'sim');
    await m.ate(a.id, (x) => x.permissao?.texto === 'npm install', 'pedido que será respondido no terminal');
    t = await m.ate(a.id, (x) => !x.permissao, 'respondido no terminal: some da tela');
    await m.ate(a.id, parado, 'termina');
    ok(m.linhas().filter((x) => x.cmd).map((x) => x.r).join() === 'allow,allow,deny,allow', 'respostas chegam ao agente ' + JSON.stringify(m.linhas().filter((x) => x.cmd)));
    const c = await m.f.criar({ root, pedido: 'comando npm test', agente: 'codex' });
    t = await m.ate(c.id, (x) => x.permissao, 'pedido do codex'); m.f.responder(c.id, t.permissao.id, 'nao');
    await m.ate(c.id, parado, 'codex segue'); ok(m.linhas().filter((x) => x.cmd).at(-1).r === 'deny', 'resposta chega ao codex pelo mensageiro');
    // o servidor local não aceita quem não tem o passe
    const cfg = JSON.parse(fs.readFileSync(path.join(m.DATA, 'frota/config', a.id + '.json'), 'utf8')); const url = cfg.hooks.Stop[0].hooks[0].url;
    ok((await fetch(url, { method: 'POST', body: '{}' })).status === 403 && (await fetch(url, { headers: cfg.hooks.Stop[0].hooks[0].headers })).status === 403, 'sem passe, recusado');
    ok((fs.statSync(path.join(m.DATA, 'frota/config', a.id + '.json')).mode & 0o077) === 0, 'passe só para a pessoa');
    m.f.fechar();
  },
  async juntar() {
    const root = projetoNovo(), m = motor();
    const a = await m.f.criar({ root, pedido: 'Preço novo\nescrever preco.txt um|DOIS|tres\nesperar 600', agente: 'claude' });
    await falha(m.f.juntar(a.id), /ainda está trabalhando/, 'juntar trabalhando');
    await m.ate(a.id, (t) => parado(t) && t.mudou.arquivos === 1, 'termina'); await dorme(500);
    const wt = m.copia(a.id);
    m.sim = false; ok((await m.f.juntar(a.id)).ok === false && fs.readFileSync(path.join(root, 'preco.txt'), 'utf8').includes('dois'), 'sem confirmar, nada muda'); m.sim = true;
    fs.writeFileSync(path.join(root, 'preco.txt'), 'mexido\n'); await falha(m.f.juntar(a.id), /não gravadas em preco\.txt/, 'projeto com mudança não gravada'); ok(fs.readFileSync(path.join(root, 'preco.txt'), 'utf8') === 'mexido\n', 'mudança da pessoa preservada'); g(root, 'checkout', '--', 'preco.txt');
    g(root, 'checkout', '-q', '-b', 'outro'); await falha(m.f.juntar(a.id), /ramo outro/, 'projeto em outro ramo'); g(root, 'checkout', '-q', 'main');
    fs.writeFileSync(path.join(wt, '.env'), 'X=1\n'); await falha(m.f.juntar(a.id), /chaves ou senhas/, 'arquivo de chaves'); fs.rmSync(path.join(wt, '.env'));
    fs.mkdirSync(path.join(wt, 'node_modules')); fs.writeFileSync(path.join(wt, 'node_modules/x'), '');
    const r = await m.f.juntar(a.id);
    ok(r.ok && !r.sobrou, 'juntou ' + JSON.stringify(r));
    ok(fs.readFileSync(path.join(root, 'preco.txt'), 'utf8').includes('DOIS') && g(root, 'status', '--porcelain') === '', 'projeto com a mudança e limpo');
    ok(!fs.existsSync(wt) && !g(root, 'branch').includes('trama/') && g(root, 'worktree', 'list').trim().split('\n').length === 1, 'cópia e ramo removidos');
    ok(!fs.existsSync(path.join(T, 'gancho-rodou')), 'ganchos do projeto não rodam');
    const t = m.t(a.id); ok(t.juntada?.commit && !t.viva && t.mudou.arquivos === 1, 'fato guardado');
    ok((await m.f.arquivos(a.id)).length === 1 && (await m.f.diff(a.id, 'preco.txt')).includes('+DOIS'), 'ainda dá para ver o que mudou');
    await falha(m.f.mandar(a.id, 'x'), /já está no projeto/, 'recado depois de juntar');
    ok(m.perguntas.every((p) => p.detalhe.includes('nada é enviado')), 'confirmação explica'); m.f.fechar();
  },
  async conflito() {
    const root = projetoNovo(), m = motor();
    const [a, b] = [await m.f.criar({ root, pedido: 'A\nescrever preco.txt um|AAA|tres', agente: 'claude' }), await m.f.criar({ root, pedido: 'B\nescrever preco.txt um|BBB|tres', agente: 'claude' })];
    for (const x of [a, b]) await m.ate(x.id, (t) => parado(t) && t.mudou.arquivos === 1, 'termina');
    ok((await m.f.juntar(a.id)).ok, 'primeira junta');
    const r = await m.f.juntar(b.id); ok(!r.ok && r.conflito?.join() === 'preco.txt' && m.t(b.id).conflito?.join() === 'preco.txt', 'conflito avisado ' + JSON.stringify(r));
    ok(m.perguntas.length === 1 && g(root, 'status', '--porcelain') === '', 'conflito não pergunta nem suja o projeto');
    await m.f.acertar(b.id);
    await m.ate(b.id, (t) => parado(t) && t.turnos === 2 && !t.conflito, 'agente acerta');
    const l = await m.f.arquivos(b.id); ok(l.length === 1 && l[0].mais === 1, 'mostra só o que é desta tarefa ' + JSON.stringify(l));
    ok((await m.f.juntar(b.id)).ok && fs.readFileSync(path.join(root, 'preco.txt'), 'utf8') === 'um\nBBB\nAAA\ntres\n', 'as duas mudanças no projeto');
    m.f.fechar();
    // agente que não resolve: as marcas esquecidas não entram
    const m2 = motor({ NAO_RESOLVE: '1' }); const c = await m2.f.criar({ root, pedido: 'C\nescrever preco.txt zero', agente: 'claude' });
    await m2.ate(c.id, (t) => parado(t) && t.mudou.arquivos === 1, 'termina'); fs.writeFileSync(path.join(root, 'preco.txt'), 'cem\n'); g(root, '-c', 'core.hooksPath=/dev/null', 'commit', '-qam', 'z');
    ok((await m2.f.juntar(c.id)).conflito, 'conflito'); await m2.f.acertar(c.id); await m2.ate(c.id, (t) => parado(t) && t.turnos === 2, 'não resolveu');
    await falha(m2.f.juntar(c.id), /duas versões misturadas/, 'marcas esquecidas'); m2.f.fechar();
  },
  // o agente mexeu no que liga a cópia ao projeto, ou trocou a pasta dos recados por um atalho para fora
  async trocado() {
    const root = projetoNovo(), m = motor();
    const [a, b] = await Promise.all([m.f.criar({ root, pedido: 'Um\nescrever a.txt x', agente: 'claude' }), m.f.criar({ root, pedido: 'Dois\nescrever b.txt x', agente: 'claude' })]);
    await Promise.all([a, b].map((x) => m.ate(x.id, (t) => parado(t) && t.mudou.arquivos === 1, 'termina')));
    await dorme(500);
    // repositório de fora com um filtro que rodaria um programa assim que o trama olhasse as mudanças
    const ruim = path.join(T, 'ruim'); fs.mkdirSync(ruim); g(ruim, 'init', '-q'); g(ruim, 'config', 'filter.x.clean', `touch "${T}/filtro-rodou"; cat`);
    const ca = m.copia(a.id), elo = fs.readFileSync(path.join(ca, '.git'), 'utf8');
    fs.writeFileSync(path.join(ca, '.gitattributes'), '* filter=x\n'); fs.writeFileSync(path.join(ca, '.git'), `gitdir: ${ruim}/.git\n`);
    await falha(m.f.arquivos(a.id), /ligação/, 'cópia ligada a outro lugar não é lida');
    await falha(m.f.juntar(a.id), /ligação/, 'cópia ligada a outro lugar não é juntada');
    ok(!fs.existsSync(path.join(T, 'filtro-rodou')), 'filtro de fora não roda');
    fs.writeFileSync(path.join(ca, '.git'), elo); fs.rmSync(path.join(ca, '.gitattributes'));
    ok((await m.f.arquivos(a.id)).length === 1, 'com a ligação certa volta a ler');
    const cb = m.copia(b.id), fora = path.join(T, 'fora'); fs.mkdirSync(fora);
    fs.rmSync(path.join(cb, '.trama'), { recursive: true }); fs.symlinkSync(fora, path.join(cb, '.trama'));
    await falha(m.f.mandar(b.id, 'Ajuste'), /pasta de recados/, 'recado não sai da cópia por um atalho');
    ok(fs.readdirSync(fora).length === 0, 'nada escrito fora da cópia');
    // o ramo da tarefa andou depois da conferência: só a versão conferida entra
    const antes = m.f.juntar(a.id); m.sim = new Promise((r) => { m.solta = r; });
    while (m.perguntas.length < 1) await dorme(20);
    fs.writeFileSync(path.join(ca, 'depois.txt'), 'x'); g(ca, 'add', '-A'); g(ca, '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'depois'); m.solta(true);
    const r = await antes;
    ok(r.ok && fs.existsSync(path.join(root, 'a.txt')) && !fs.existsSync(path.join(root, 'depois.txt')), 'só a versão conferida entra no projeto');
    ok(g(root, 'branch', '--list', m.t(a.id).ramo).trim() !== '', 'o que veio depois não se perde');
    m.f.fechar();
  },
  // repositório dentro da cópia: não roda nada dele e não entra vazio no projeto
  async aninhado() {
    const root = projetoNovo(), m = motor(), filtro = path.join(T, 'filtro-aninhado');
    const armar = (dir) => { fs.mkdirSync(dir, { recursive: true }); g(dir, 'init', '-q'); fs.writeFileSync(path.join(dir, 'x.txt'), 'x\n'); g(dir, 'add', '-A'); g(dir, '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'x'); g(dir, 'config', 'filter.x.clean', `touch "${filtro}"; cat`); fs.writeFileSync(path.join(dir, '.gitattributes'), '* filter=x\n'); fs.writeFileSync(path.join(dir, 'x.txt'), 'y\n'); };
    // projeto que já tem um submódulo
    const lib = path.join(T, 'lib-de-fora'); fs.mkdirSync(lib); g(lib, 'init', '-q'); fs.writeFileSync(path.join(lib, 'l.txt'), 'l\n'); g(lib, 'add', '-A'); g(lib, 'commit', '-qm', 'l');
    g(root, '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', lib, 'lib'); g(root, '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'lib');
    const [a, b, c] = await Promise.all(['a', 'b', 'c'].map((n) => m.f.criar({ root, pedido: `${n}\nescrever ${n}.txt x`, agente: 'claude' })));
    await Promise.all([a, b, c].map((x) => m.ate(x.id, (t) => parado(t) && t.mudou.arquivos === 1, 'termina')));
    await dorme(500);
    const ca = m.copia(a.id); armar(path.join(ca, 'lib')); fs.appendFileSync(path.join(ca, '.gitmodules'), '\tignore = none\n');
    await m.f.arquivos(a.id).catch(() => {}); await falha(m.f.juntar(a.id), /lib/, 'submódulo trocado');
    ok(!fs.existsSync(filtro), 'olhar as mudanças não roda nada de um submódulo trocado');
    const cb = m.copia(b.id); armar(path.join(cb, 'site')); fs.writeFileSync(path.join(cb, '.gitmodules'), '[submodule "site"]\n\tpath = site\n\turl = x\n\tignore = none\n');
    await falha(m.f.juntar(b.id), /site.*histórico próprio/, 'repositório novo dentro da cópia'); await m.f.arquivos(b.id);
    ok(!fs.existsSync(filtro) && !fs.existsSync(path.join(root, 'site')), 'nem roda nem entra vazio');
    fs.rmSync(path.join(cb, 'site/.git'), { recursive: true }); fs.rmSync(path.join(cb, 'site/.gitattributes')); g(cb, 'checkout', '--', '.gitmodules');
    ok((await m.f.juntar(b.id)).ok && fs.existsSync(path.join(root, 'site/x.txt')), 'sem o .git de dentro, entra inteira');
    // o agente já tinha colocado o ponteiro no índice
    const cc = m.copia(c.id); armar(path.join(cc, 'outra')); g(cc, 'add', 'outra'); fs.rmSync(filtro, { force: true });
    await falha(m.f.juntar(c.id), /outra.*histórico próprio/, 'ponteiro já no índice'); ok(!fs.existsSync(filtro), 'nem com o ponteiro no índice');
    m.f.fechar();
  },
  /** Os passos reais do agente e a cópia aberta pelos cards do trama. */
  async passos() {
    const root = projetoNovo(), m = motor();
    const a = await m.f.criar({ root, pedido: 'Campo\nler preco.txt\nler package.json\nescrever preco.txt um|A|tres\nfalhar npm test\nescrever preco.txt um|B|tres\npassar npm test\ncomando git push', agente: 'claude' });
    const p = await m.ate(a.id, (t) => t.permissao, 'pede para enviar'); m.f.responder(a.id, p.permissao.id, 'nao');
    const t = await m.ate(a.id, (x) => parado(x) && x.mudou.arquivos === 1, 'termina'), l = t.passos ?? [];
    ok(l.map((x) => x.tipo + (x.ok === false ? '!' : x.ok ? '+' : '')).join(' ') === 'voce leu+ editou+ conferiu! editou+ conferiu+ rodou terminou', 'passos: ' + JSON.stringify(l));
    ok(l[1].vezes === 2 && /1 teste falhou/.test(l[3].erro) && l.at(-2).negado === true && l.every((x) => !('id' in x)), 'leituras juntas, erro guardado, negado marcado');
    // a cópia abre pelo apelido, e a pessoa mexe nela sem o projeto mudar
    const c = m.f.copiaAberta(a.id); fs.writeFileSync(path.join(c, 'meu.txt'), 'x\n'); m.f.tocou(a.id);
    await m.ate(a.id, (x) => x.mudou.arquivos === 2, 'edição da pessoa entra na conta'); ok(!fs.existsSync(path.join(root, 'meu.txt')), 'o projeto continua igual');
    // mesmo número de linhas, conteúdo outro: o retrato muda
    const r1 = await m.f.retrato(a.id), v1 = m.t(a.id); fs.writeFileSync(path.join(c, 'meu.txt'), 'y\n'); const r2 = await m.f.retrato(a.id);
    ok(r1 && r1 === v1.retrato && r2 !== r1 && r2 === await m.f.retrato(a.id) && m.t(a.id).retrato === r2 && m.t(a.id).mudou.mais === v1.mudou.mais, 'retrato troca com o conteúdo');
    ok((await m.f.diff(a.id, 'meu.txt')).includes('+y'), 'diff depois da mudança');
    ok((await m.f.juntar(a.id)).ok && fs.existsSync(path.join(root, 'meu.txt')), 'entra junto');
    await falha(Promise.resolve().then(() => m.f.copiaAberta(a.id)), /já está no projeto/, 'cópia juntada não abre');
    m.f.fechar();
  },
  async cuidados() {
    const root = projetoNovo(), m = motor({ NAO_RESOLVE: '1' });
    fs.writeFileSync(path.join(root, 'grande.txt'), 'linha\n'.repeat(90_000)); fs.writeFileSync(path.join(root, 'página.txt'), 'a\n'); fs.mkdirSync(path.join(root, 'apps/site'), { recursive: true }); fs.writeFileSync(path.join(root, 'apps/site/i.txt'), 'i\n');
    g(root, 'add', '-A'); g(root, '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'mais');
    const nova = (pedido, r = root) => m.f.criar({ root: r, pedido, agente: 'claude' });
    const [ramo, seg, gr, ac, sub, st] = await Promise.all([nova('Ramo\nescrever r.txt x'), nova('Segredo\nescrever s.txt x'), nova('Grande\nescrever grande.txt outra'), nova('Acento\nescrever página.txt b'), nova('Sub\nescrever i.txt b', path.join(root, 'apps/site')), nova('Palco\nescrever p.txt x')]);
    await Promise.all([ramo, seg, gr, ac, sub, st].map((x) => m.ate(x.id, (t) => parado(t) && t.mudou.arquivos === 1, 'termina ' + x.titulo)));
    await dorme(500);
    // o projeto trocou de ramo com a pergunta aberta
    m.sim = new Promise((r) => { m.solta = r; }); const j = m.f.juntar(ramo.id); while (!m.perguntas.length) await dorme(20);
    g(root, 'checkout', '-q', '-b', 'producao'); m.solta(true);
    await falha(j, /ramo/, 'ramo trocado com a pergunta aberta'); ok(!fs.existsSync(path.join(root, 'r.txt')), 'nada entra no ramo errado');
    g(root, 'checkout', '-q', 'main'); m.sim = true;
    // chave escondida depois de milhares de arquivos novos
    const cs = m.copia(seg.id); fs.mkdirSync(path.join(cs, 'dados')); for (let i = 0; i < 2100; i++) fs.writeFileSync(path.join(cs, `dados/${i}.json`), '{}'); fs.writeFileSync(path.join(cs, 'servidor.pem'), 'x');
    await falha(m.f.juntar(seg.id), /servidor\.pem/, 'chave depois do arquivo 2000');
    // marcas de conflito num arquivo grande, mesmo se o agente já marcou como resolvido
    fs.writeFileSync(path.join(root, 'grande.txt'), 'do projeto\n' + 'linha\n'.repeat(90_000)); fs.writeFileSync(path.join(root, 'página.txt'), 'c\n'); g(root, 'add', '-A'); g(root, '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'p');
    const cg = m.copia(gr.id); fs.writeFileSync(path.join(cg, 'grande.txt'), 'do agente\n' + 'linha\n'.repeat(90_000));
    const r = await m.f.juntar(gr.id); ok(r.conflito?.[0] === 'grande.txt', 'conflito no arquivo grande ' + JSON.stringify(r));
    ok(JSON.stringify((await m.f.juntar(ac.id)).conflito) === '["página.txt"]', 'nome com acento no conflito ' + JSON.stringify(m.t(ac.id).conflito));
    await m.f.acertar(gr.id); await m.ate(gr.id, (t) => parado(t) && t.turnos === 2, 'acerto sem resolver');
    await falha(m.f.juntar(gr.id), /duas versões/, 'marcas num arquivo grande'); g(cg, 'add', 'grande.txt'); await falha(m.f.juntar(gr.id), /duas versões/, 'marcas escondidas com git add');
    // a pasta do projeto dentro da cópia virou um atalho para fora
    ok(m.t(sub.id).raiz === path.join(root, 'apps/site') && m.t(sub.id).root === root, 'a tarefa sabe de que pasta saiu ' + m.t(sub.id).raiz);
    const cu = m.copia(sub.id), fora = path.join(T, 'fora-sub'); fs.mkdirSync(fora); await m.f.parar(sub.id); fs.renameSync(path.join(cu, 'apps/site'), path.join(cu, 'apps/antes')); fs.symlinkSync(fora, path.join(cu, 'apps/site'));
    const quantos = m.linhas().length; await falha(m.f.mandar(sub.id, 'Ajuste'), /trocada/, 'agente não reabre fora da cópia'); ok(m.linhas().length === quantos && !fs.readdirSync(fora).length, 'nada abriu nem foi escrito fora');
    // arquivo já preparado no projeto (git add) também tem aviso em português
    fs.writeFileSync(path.join(root, 'p.txt'), 'do projeto'); g(root, 'add', 'p.txt'); await falha(m.f.juntar(st.id), /não gravadas em p\.txt/, 'arquivo preparado no projeto'); g(root, 'reset', '-q', '--hard');
    // a cópia que sobrou depois de juntar não fica esquecida
    m.perguntas.length = 0; m.sim = new Promise((x) => { m.solta = x; }); const jj = m.f.juntar(st.id); while (!m.perguntas.length) await dorme(20);
    const cp = m.copia(st.id); fs.writeFileSync(path.join(cp, 'depois.txt'), 'x'); m.solta(true); const rr = await jj; ok(rr.ok && rr.sobrou && fs.existsSync(cp), 'cópia com trabalho novo fica');
    m.sim = false; ok((await m.f.descartar(st.id)) === false && m.t(st.id) && fs.existsSync(cp) && m.perguntas.at(-1).detalhe.includes(cp), 'tirar do quadro avisa da cópia que sobrou');
    m.sim = true; ok(await m.f.descartar(st.id) && !m.t(st.id) && !fs.existsSync(cp) && !g(root, 'branch', '--list', st.ramo).trim(), 'e apaga quando a pessoa aceita');
    m.f.fechar();
    // fechou antes da primeira mensagem: continuar recomeça a conversa em vez de procurar uma que não existe
    const extra = { NAO_COMECA: '1' }, m2 = motor(extra), z = await m2.f.criar({ root, pedido: 'Zero\nescrever z.txt x', agente: 'claude' }); await m2.ate(z.id, (t) => !t.viva, 'fecha antes de começar');
    delete extra.NAO_COMECA; await m2.f.continuar(z.id); await m2.ate(z.id, (t) => parado(t), 'recomeça'); const ult = m2.linhas().at(-1).args; ok(!ult.includes('--resume') && ult.at(-1).includes('pedido.md'), 'recomeço ' + JSON.stringify(ult.slice(-3)));
    await m2.f.parar(z.id); await m2.f.continuar(z.id); await m2.ate(z.id, (t) => parado(t) && t.turnos >= 2, 'retoma'); ok(m2.linhas().filter((l) => l.args).at(-1).args.includes('--resume'), 'depois de conversar, retoma'); m2.f.fechar();
  },
  async resto() {
    // morreu no meio, reabrir o app, continuar, descartar
    const root = projetoNovo(), m = motor();
    const a = await m.f.criar({ root, pedido: 'escrever a.txt x\nmorrer', agente: 'claude' });
    let t = await m.ate(a.id, (x) => !x.viva, 'morre'); ok(t.atividade === 'saiu' && t.codigo === 3, 'parou no meio');
    const b = await m.f.criar({ root, pedido: 'esperar 60000', agente: 'claude' }); await m.ate(b.id, (x) => x.atividade === 'trabalhando', 'trabalhando'); ok(m.f.emAndamento() === 1, 'segura a atualização');
    m.f.fechar(); await dorme(300);
    const m2 = motor({}, m.DATA); t = m2.t(b.id); ok(t && !t.viva && t.atividade === 'saiu' && m2.f.emAndamento() === 0, 'app reaberto: parou');
    fs.writeFileSync(path.join(m2.copia(b.id), '.trama/pedido.md'), 'x'); await m2.f.continuar(b.id);
    await m2.ate(b.id, parado, 'continuou'); ok(m2.linhas()[0].args.includes('--resume') && m2.linhas()[0].args.includes(t.sessaoId), 'mesma conversa');
    m2.sim = false; ok(await m2.f.descartar(a.id) === false && m2.t(a.id), 'descartar pede confirmação'); m2.sim = true;
    const wt = m2.copia(a.id); await m2.f.descartar(a.id); await m2.f.descartar(b.id); ok(!m2.f.lista().length && !fs.existsSync(wt) && !g(root, 'branch').includes('trama/'), 'descartada sem sobras');
    // recado sem confirmação, confiança, sem agente, entradas ruins
    m2.sem = 'codex'; await falha(m2.f.criar({ root, pedido: 'x', agente: 'codex' }), /não está instalado/, 'sem o programa'); ok(!g(root, 'branch').includes('trama/'), 'nada criado');
    await falha(m2.f.criar({ root, pedido: '  ', agente: 'claude' }), /Escreva/, 'pedido vazio'); await falha(m2.f.criar({ root, pedido: 'x', agente: 'claude', modelo: 'a;b' }), /modelo inválido/, 'modelo');
    await falha(m2.f.criar({ root, pedido: 'x', agente: '__proto__' }), /Escolha/, 'agente'); m2.f.fechar();
    const m3 = motor({ PERGUNTA_CONFIANCA: '1' }); const c = await m3.f.criar({ root, pedido: 'escrever c.txt x', agente: 'claude' });
    await m3.ate(c.id, (x) => x.confianca, 'pergunta de confiança'); await m3.ate(c.id, (x) => parado(x) && !x.confianca, 'confiança respondida'); m3.f.fechar();
    // pasta sem histórico, projeto numa subpasta
    const m4 = motor(), nova = path.join(T, 'nova'); fs.mkdirSync(path.join(nova, 'node_modules'), { recursive: true }); fs.writeFileSync(path.join(nova, 'node_modules/x'), ''); fs.writeFileSync(path.join(nova, '.env'), 'A=1'); fs.writeFileSync(path.join(nova, 'index.html'), 'oi');
    ok(!(await m4.f.projeto(nova)).pronto, 'sem histórico'); const p = await m4.f.preparar(nova); ok(p.pronto && p.ramo === 'main' && p.semGravar === 0 && g(nova, 'ls-files').trim() === '.gitignore\nindex.html', 'histórico criado sem chaves: ' + g(nova, 'ls-files'));
    const mono = projetoNovo(); fs.mkdirSync(path.join(mono, 'apps/site'), { recursive: true }); fs.writeFileSync(path.join(mono, 'apps/site/a.txt'), 'a\n'); g(mono, 'add', '-A'); g(mono, '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'site');
    const s = await m4.f.criar({ root: path.join(mono, 'apps/site'), pedido: 'escrever a.txt b', agente: 'claude' }); await m4.ate(s.id, (x) => parado(x) && x.mudou.arquivos === 1, 'subpasta');
    ok(m4.linhas()[0].cwd.endsWith('apps/site') && (await m4.f.juntar(s.id)).ok && fs.readFileSync(path.join(mono, 'apps/site/a.txt'), 'utf8') === 'b\n', 'projeto numa subpasta'); m4.f.fechar();
  },
};
(async () => {
  const quais = process.argv[2] ? [process.argv[2]] : Object.keys(PARTES);
  await Promise.all(quais.map((q) => PARTES[q]().catch((e) => erros.push(`${q}: ${e.stack}`))));
  await dorme(300); fs.rmSync(T, { recursive: true, force: true, maxRetries: 3 });
  console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
})();
