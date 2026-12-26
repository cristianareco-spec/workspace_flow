// Novidades do repositório (0.46): olhar a internet sem tocar no projeto, e atualizar sem perder nada da pessoa.
// Motor e Git de verdade; a "internet" é um repositório nesta máquina. Uso: node tests/novidades-motor-0.46.cjs [parte]
const { texto, WIN, fs, path, T, g, ok, dorme, falha, motor, rodar } = require('./apoio/motor-frota.cjs');
const { criarNovidades, lerRemoto, bibliotecas } = require('../electron/novidades.cjs'), { createHash } = require('node:crypto'), http = require('node:http');

const igual = (a, b, m) => { const [x, y] = [a, b].map((v) => JSON.stringify(v)); ok(x === y, `${m}\n  deu:    ${x}\n  queria: ${y}`); };
const poe = (dir, arqs) => { for (const [f, c] of Object.entries(arqs)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); if (c === null) fs.rmSync(path.join(dir, f)); else fs.writeFileSync(path.join(dir, f), c); } };
const ler = (...p) => { try { return texto(...p); } catch (e) { return e.code; } };
const versao = (dir, r = 'HEAD') => g(dir, 'rev-parse', r).trim();
const grava = (dir, arqs, m) => { poe(dir, arqs); g(dir, 'add', '-A'); g(dir, '-c', 'user.name=Bia', '-c', 'user.email=bia@exemplo.test', 'commit', '-qm', m); };
/** Tudo o que há numa pasta, com o conteúdo: serve para provar que nada mudou. */
const retrato = (dir) => { const l = []; const anda = (d) => { for (const x of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const p = path.join(d, x.name); if (x.isDirectory()) anda(p); else l.push(`${path.relative(dir, p)} ${createHash('sha1').update(x.isSymbolicLink() ? fs.readlinkSync(p) : fs.readFileSync(p)).digest('hex')} ${fs.lstatSync(p).mtimeMs}`); } }; anda(dir); return l.join('\n'); };
let n = 0;
/** Um repositório "na internet", a cópia de quem trabalha nele (Bia) e o projeto que a pessoa clonou. */
function mundo({ clone = [], arqs = {} } = {}) {
  const casa = fs.mkdtempSync(path.join(T, `nov${++n}-`)), la = path.join(casa, 'la.git'), bia = path.join(casa, 'bia'), eu = path.join(casa, 'loja');
  g(casa, 'init', '-q', '--bare', '-b', 'main', la); g(la, 'config', 'uploadpack.allowFilter', 'true'); g(casa, 'clone', '-q', `file://${la.replace(/\\/g, '/').replace(/^([A-Z]:)/i, '/$1')}`, bia); g(bia, 'checkout', '-q', '-B', 'main');
  grava(bia, { 'app.txt': 'um\ndois\ntrês\nquatro\ncinco\n', 'outro.txt': 'outro\n', 'package.json': '{}\n', ...arqs }, 'Começo'); g(bia, 'push', '-q', '-u', 'origin', 'main');
  g(casa, 'clone', '-q', ...clone, `file://${la.replace(/\\/g, '/').replace(/^([A-Z]:)/i, '/$1')}`, eu); g(eu, 'config', 'user.name', 'Ana'); g(eu, 'config', 'user.email', 'ana@exemplo.test'); g(eu, 'config', 'core.autocrlf', 'false');
  const m = motor(), DATA = path.join(casa, 'dados'), mudou = [], nov = criarNovidades({ DATA, nucleo: m.f.nucleo, protocolos: ['file'], folga: 0, aoMudar: (x) => mudou.push(x), segredo: (f) => /(^|\/)\.env$/.test(f) });
  return { casa, la, bia, eu, m, DATA, mudou, nov, envia: (arqs, t, ...mais) => { grava(bia, arqs, t); g(bia, 'push', '-q', ...mais, 'origin', 'HEAD'); return versao(bia); }, fim: () => { nov.fechar(); m.f.fechar(); } };
}
const deu = async (p) => { try { await p; return ''; } catch (e) { return e.message; } };

rodar({
  /** Nada de novo: diz isso, e a pasta do projeto fica igual, byte por byte, inclusive a parte do Git. */
  async emdia() {
    const w = mundo(), antes = retrato(w.eu), e = await w.nov.olhar(w.eu, { forca: true });
    igual([e.tem, e.jeito, e.quantas, e.minhas, e.ramo, e.erro ?? ''], [true, 'em-dia', 0, 0, 'main', ''], 'em dia'); ok(e.quando > 0, 'guarda a hora em que olhou'); igual(retrato(w.eu), antes, 'olhar não toca no projeto'); w.fim();
  },
  /** Chegou coisa: conta, diz o que é, o que muda e se as bibliotecas mudaram. O projeto continua intacto. */
  async novas() {
    const w = mundo(); w.envia({ 'app.txt': 'um\ndois\ntrês\nquatro\ncinco\nseis\n' }, 'Sexta linha'); w.envia({ 'novo/tela.txt': 'oi\n', 'outro.txt': null }, 'Tela nova\u202e do \u0007avesso'); w.envia({ 'package.json': '{"a":1}\n' }, 'Biblioteca');
    const antes = retrato(w.eu), e = await w.nov.olhar(w.eu);
    igual([e.jeito, e.quantas, e.minhas, e.total], ['reto', 3, 0, 4], 'conta'); igual(e.commits.map((x) => [x.titulo, x.autor]), [['Biblioteca', 'Bia'], ['Tela nova do avesso', 'Bia'], ['Sexta linha', 'Bia']], 'a mais nova primeiro, sem letras escondidas');
    igual(e.arquivos, [{ f: 'app.txt', st: 'M' }, { f: 'novo/tela.txt', st: 'A' }, { f: 'outro.txt', st: 'D' }, { f: 'package.json', st: 'M' }], 'o que muda'); igual([e.bibliotecas, e.mexidos], [['package.json'], []], 'bibliotecas e o que a pessoa mexeu');
    igual(retrato(w.eu), antes, 'olhar não toca no projeto'); ok(w.mudou.some((x) => x.olhando) && w.mudou.at(-1).quantas === 3 && !w.mudou.at(-1).olhando, 'a tela fica sabendo'); w.fim();
  },
  /** Atualizar anda até a versão nova, sem criar junção à toa. */
  async traz() {
    const w = mundo(), nova = w.envia({ 'app.txt': 'outro texto\n', 'pasta/a.txt': 'a\n', 'outro.txt': null }, 'Três mudanças'), e = await w.nov.olhar(w.eu); igual(e.novo, nova, 'a versão de lá');
    const r = await w.nov.trazer(w.eu, e.novo); igual([r.ok, r.arquivos, r.bibliotecas, r.presos], [true, 3, [], []], 'atualizou'); igual([versao(w.eu), versao(w.eu, 'refs/remotes/origin/main')], [nova, nova], 'o projeto está na versão de lá, e o Git sabe');
    igual([ler(w.eu, 'app.txt'), ler(w.eu, 'pasta/a.txt'), ler(w.eu, 'outro.txt'), g(w.eu, 'status', '--porcelain')], ['outro texto\n', 'a\n', 'ENOENT', ''], 'os arquivos'); igual(fs.readdirSync(path.join(w.DATA, 'novidades')), [], 'nada sobra na pasta do trama');
    const d = await w.nov.olhar(w.eu); igual([d.jeito, d.quantas], ['em-dia', 0], 'e agora está em dia'); w.fim();
  },
  /** Mexeu em outros arquivos: atualiza, e o que a pessoa fez continua lá, sem gravar por ela. */
  async mexido() {
    const w = mundo(); w.envia({ 'app.txt': 'novo\n' }, 'Muda o app'); poe(w.eu, { 'outro.txt': 'mexi aqui\n', 'rascunho.txt': 'meu\n' });
    const e = await w.nov.olhar(w.eu); igual([e.mexidos, e.soltos, e.prefixo], [[], 2, ''], 'nada em comum, e conta o que fica como está'); await w.nov.trazer(w.eu, e.novo);
    igual([ler(w.eu, 'app.txt'), ler(w.eu, 'outro.txt'), ler(w.eu, 'rascunho.txt'), g(w.eu, 'status', '--porcelain')], ['novo\n', 'mexi aqui\n', 'meu\n', ' M outro.txt\n?? rascunho.txt\n'], 'o trabalho da pessoa fica como estava'); w.fim();
  },
  /** Mexeu nos mesmos arquivos: diz quais, não passa por cima, e com a palavra dela grava e junta. */
  async porcima() {
    const w = mundo(); w.envia({ 'app.txt': 'UM\ndois\ntrês\nquatro\ncinco\n', 'novo.txt': 'de lá\n' }, 'Muda o começo'); poe(w.eu, { 'app.txt': 'um\ndois\ntrês\nquatro\nCINCO\n' });
    const e = await w.nov.olhar(w.eu); igual([e.mexidos, e.soltos], [['app.txt'], 0], 'avisa antes'); const cabeca = versao(w.eu);
    ok(/mudanças não gravadas em app\.txt\. Grave essas mudanças antes de atualizar\./.test(await deu(w.nov.trazer(w.eu, e.novo))), 'sem a palavra dela, recusa'); igual([versao(w.eu), ler(w.eu, 'app.txt'), ler(w.eu, 'novo.txt')], [cabeca, 'um\ndois\ntrês\nquatro\nCINCO\n', 'ENOENT'], 'e nada mudou');
    const r = await w.nov.trazer(w.eu, e.novo, { gravar: true }); igual([r.ok, ler(w.eu, 'app.txt'), ler(w.eu, 'novo.txt'), g(w.eu, 'status', '--porcelain')], [true, 'UM\ndois\ntrês\nquatro\nCINCO\n', 'de lá\n', ''], 'com a palavra dela, os dois ficam');
    igual(g(w.eu, 'log', '--format=%s', '-3').trim().split('\n').sort(), ['Juntar as novidades de ' + e.lugar, 'Minhas mudanças, antes de atualizar', 'Muda o começo'].sort(), 'o histórico conta o que houve'); const d = await w.nov.olhar(w.eu); igual([d.jeito, d.quantas, d.minhas], ['em-dia', 0, 2], 'em dia, com duas versões só daqui'); w.fim();
  },
  /** Os dois mexeram na mesma linha: descobre antes de gravar, e o projeto fica exatamente como estava. */
  async mesmalinha() {
    const w = mundo(); w.envia({ 'app.txt': 'de lá\ndois\ntrês\nquatro\ncinco\n' }, 'Lá'); poe(w.eu, { 'app.txt': 'daqui\ndois\ntrês\nquatro\ncinco\n', 'solto.txt': 'meu' });
    const e = await w.nov.olhar(w.eu), st = g(w.eu, 'status', '--porcelain'), cabeca = versao(w.eu), r = await w.nov.trazer(w.eu, e.novo, { gravar: true });
    igual([r.ok, r.conflito], [false, ['app.txt']], 'conta onde'); igual([versao(w.eu), g(w.eu, 'status', '--porcelain'), ler(w.eu, 'app.txt'), ler(w.eu, 'solto.txt')], [cabeca, st, 'daqui\ndois\ntrês\nquatro\ncinco\n', 'meu'], 'e nada mudou'); w.fim();
  },
  /** A pessoa tem versões gravadas que não foram para lá: junta as duas histórias. */
  async seguiu() {
    const w = mundo(); const nova = w.envia({ 'app.txt': 'UM\ndois\ntrês\nquatro\ncinco\n' }, 'Lá'); grava(w.eu, { 'outro.txt': 'daqui\n' }, 'Aqui'); const minha = versao(w.eu);
    const e = await w.nov.olhar(w.eu); igual([e.jeito, e.quantas, e.minhas], ['junta', 1, 1], 'um de cada lado'); const r = await w.nov.trazer(w.eu, e.novo); igual(r.ok, true, 'junta');
    igual(g(w.eu, 'log', '-1', '--format=%P').trim().split(' '), [minha, nova], 'com os dois lados'); igual([ler(w.eu, 'app.txt'), ler(w.eu, 'outro.txt')], ['UM\ndois\ntrês\nquatro\ncinco\n', 'daqui\n'], 'e os dois trabalhos'); w.fim();
  },
  /** As duas histórias se chocam: diz onde antes do clique, e deixa a versão de lá ao alcance do agente que vai juntar. */
  async choque() {
    const w = mundo(), nova = w.envia({ 'app.txt': 'de lá\ndois\ntrês\nquatro\ncinco\n' }, 'Lá'); grava(w.eu, { 'app.txt': 'daqui\ndois\ntrês\nquatro\ncinco\n' }, 'Aqui'); const cabeca = versao(w.eu);
    const e = await w.nov.olhar(w.eu); igual([e.jeito, e.conflito], ['conflito', ['app.txt']], 'conta onde'); const r = await w.nov.trazer(w.eu, e.novo); igual([r.ok, r.conflito, versao(w.eu), g(w.eu, 'status', '--porcelain')], [false, ['app.txt'], cabeca, ''], 'não junta por conta própria');
    igual((await w.nov.preparar(w.eu)).ramo, 'origin/main', 'o nome que o agente usa'); igual([versao(w.eu, 'refs/remotes/origin/main'), versao(w.eu), g(w.eu, 'status', '--porcelain')], [nova, cabeca, ''], 'a versão de lá está no projeto, e nenhum arquivo mudou'); w.fim();
  },
  /** O histórico de lá foi refeito. Sem nada da pessoa, troca. Com algo dela, não mexe. */
  async refeito() {
    const w = mundo(); w.envia({ 'app.txt': 'a\n' }, 'Vai sumir'); g(w.eu, 'pull', '-q'); g(w.bia, 'reset', '-q', '--hard', 'HEAD~1'); const nova = w.envia({ 'app.txt': 'b\n', 'mais.txt': 'x\n' }, 'No lugar', '--force'); poe(w.eu, { 'meu.txt': 'meu\n' });
    let e = await w.nov.olhar(w.eu); igual([e.jeito, e.troca], ['refeito', true], 'só tinha o que veio de lá'); const r = await w.nov.trazer(w.eu, e.novo); igual([r.ok, versao(w.eu), ler(w.eu, 'app.txt'), ler(w.eu, 'mais.txt'), ler(w.eu, 'meu.txt')], [true, nova, 'b\n', 'x\n', 'meu\n'], 'troca, e o arquivo solto fica');
    grava(w.eu, { 'outro.txt': 'daqui\n' }, 'Aqui'); const cabeca = versao(w.eu); g(w.bia, 'reset', '-q', '--hard', 'HEAD~1'); w.envia({ 'app.txt': 'c\n' }, 'De novo', '--force'); e = await w.nov.olhar(w.eu); igual([e.jeito, !!e.troca], ['refeito', false], 'tem trabalho só daqui');
    ok(/só existem aqui/.test(await deu(w.nov.trazer(w.eu, e.novo))), 'não troca'); igual([versao(w.eu), g(w.eu, 'status', '--porcelain'), ler(w.eu, 'outro.txt')], [cabeca, '', 'daqui\n'], 'e nada mudou'); w.fim();
  },
  /** O que o Git ignora só existe aqui: a versão nova não passa por cima, nem andando reto nem na troca. */
  async ignorado() {
    for (const forca of [false, true]) {
      const w = mundo({ arqs: { '.gitignore': 'config.txt\n' } }); if (forca) { w.envia({ 'app.txt': 'a\n' }, 'Vai sumir'); g(w.eu, 'pull', '-q'); g(w.bia, 'reset', '-q', '--hard', 'HEAD~1'); }
      poe(w.eu, { 'config.txt': 'minha chave\n' }); poe(w.bia, { '.gitignore': '\n' }); w.envia({ 'config.txt': 'de lá\n' }, 'Passou a guardar', ...(forca ? ['--force'] : [])); const e = await w.nov.olhar(w.eu), cabeca = versao(w.eu);
      ok(/já tem config\.txt, fora do histórico, e a atualização passaria por cima/.test(await deu(w.nov.trazer(w.eu, e.novo))), `${forca ? 'troca' : 'reto'}: recusa e diz qual`); igual([ler(w.eu, 'config.txt'), versao(w.eu)], ['minha chave\n', cabeca], 'o arquivo da pessoa continua'); w.fim();
    }
  },
  /** Um projeto com armadilhas na configuração: nenhum programa dele roda porque o trama olhou, nem quando atualiza. */
  async armadilhas() {
    if (WIN) return; const w = mundo(), prova = (x) => path.join(w.casa, `rodou-${x}`), cmd = (x) => `touch '${prova(x)}' #`; w.envia({ 'app.txt': 'novo\n' }, 'Novo');
    for (const [k, v] of [['core.fsmonitor', cmd('fsmonitor')], ['core.sshCommand', cmd('ssh')], ['credential.helper', `!${cmd('helper')}`], ['core.askPass', cmd('askpass')], ['remote.origin.uploadpack', cmd('uploadpack')], ['core.alternateRefsCommand', cmd('alternate')], ['protocol.ext.allow', 'always'], ['core.gitProxy', cmd('proxy')], ['core.hooksPath', path.join(w.casa, 'ganchos')], ['uploadpack.packObjectsHook', cmd('pack')], ['core.pager', cmd('pager')], ['core.editor', cmd('editor')], ['gpg.program', cmd('gpg')], ['log.showSignature', 'true'], ['merge.verifySignatures', 'false'], ['filter.mau.clean', cmd('clean')], ['filter.mau.smudge', cmd('smudge')], ['filter.mau.process', cmd('process')], ['diff.mau.textconv', cmd('textconv')], ['merge.mau.driver', cmd('driver')]]) g(w.eu, 'config', k, v);
    fs.mkdirSync(path.join(w.eu, '.git', 'info'), { recursive: true }); fs.writeFileSync(path.join(w.eu, '.git', 'info', 'attributes'), '* filter=mau diff=mau merge=mau\n'); poe(w.eu, { 'app.txt': 'um\ndois\ntrês\nquatro\nCINCO\n' });
    for (const h of ['reference-transaction', 'post-merge', 'post-checkout', 'pre-merge-commit', 'post-index-change', 'pre-commit', 'post-commit', 'commit-msg', 'prepare-commit-msg', 'pre-auto-gc', 'post-rewrite']) for (const d of [path.join(w.casa, 'ganchos'), path.join(w.eu, '.git', 'hooks')]) { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, h), `#!/bin/sh\n${cmd(h)}\n`, { mode: 0o755 }); }
    const rodou = () => fs.readdirSync(w.casa).filter((x) => x.startsWith('rodou-')), e = await w.nov.olhar(w.eu, { forca: true }); igual([e.quantas, rodou()], [1, []], 'olhou, e nada do projeto rodou');
igual(e.mexidos, ['app.txt'], 'e ainda sabe o que a pessoa mexeu'); g(w.eu, '-c', 'core.fsmonitor=false', 'config', '--remove-section', 'filter.mau'); fs.rmSync(path.join(w.eu, '.git', 'info', 'attributes')); // na atualização o filtro vale como no git pull (LFS, git-crypt): aqui a prova é das outras armadilhas
    poe(w.eu, { 'app.txt': 'um\ndois\ntrês\nquatro\ncinco\n', 'outro.txt': 'mexi\n' }); const r = await w.nov.trazer(w.eu, e.novo, { gravar: true }); igual([r.ok, ler(w.eu, 'app.txt'), rodou()], [true, 'novo\n', []], 'atualizou, e nada do projeto rodou');
    // a contraprova: as armadilhas são de verdade, e o Git comum cai nelas
    try { g(w.eu, 'status'); } catch { /* */ } try { g(w.eu, 'fetch', 'origin'); } catch { /* */ } try { g(w.eu, 'commit', '--allow-empty', '-m', 'x'); } catch { /* */ } const caiu = rodou(); ok(['fsmonitor', 'uploadpack', 'pre-commit', 'reference-transaction'].every((x) => caiu.includes(`rodou-${x}`)), `o Git comum cai nas armadilhas: ${caiu}`); for (const x of caiu) fs.rmSync(path.join(w.casa, x));
    for (const n of ['a=b', 'mau']) { g(w.eu, 'config', `filter.${n}.clean`, cmd(`clean-${n}`)); } fs.writeFileSync(path.join(w.eu, '.git', 'info', 'attributes'), '*.txt filter=a=b\n'); w.envia({ 'app.txt': 'mais novo\n' }, 'Mais'); poe(w.eu, { 'app.txt': 'mexi de novo\n' }); const e2 = await w.nov.olhar(w.eu, { forca: true }); igual([e2.quantas, rodou()], [1, []], 'filtro com nome torto também não roda');
    // a configuração aponta para outra pasta: o trama não olha nem mexe fora do projeto
    const fora = path.join(w.casa, 'fora'); fs.mkdirSync(fora); g(w.eu, 'config', 'core.worktree', fora); igual((await w.nov.olhar(w.eu, { forca: true })).tem, false, 'pasta de trabalho desviada'); g(w.eu, 'config', '--unset', 'core.worktree');
    g(w.eu, 'config', 'remote.origin.url', `ext::sh -c ${cmd('ext').replace(/ /g, '% ')}`); igual([(await w.nov.olhar(w.eu, { forca: true })).tem, rodou()], [false, []], 'endereço que é um comando não é endereço'); w.fim();
  },
  /** Clone só do fim da história, e clone pela metade: conta e atualiza igual. */
  async raso() {
    for (const [nome, clone] of [['raso', ['--depth', '1']], ['sem os arquivos velhos', ['--filter=blob:none']]]) {
      const w = mundo({ clone, arqs: { 'velho.txt': 'x\n' } }); const nova = (w.envia({ 'app.txt': 'a\n' }, 'Um'), w.envia({ 'velho.txt': null, 'app.txt': 'b\n' }, 'Dois')), antes = retrato(w.eu), e = await w.nov.olhar(w.eu);
      igual([e.jeito, e.quantas, e.total, e.erro ?? ''], ['reto', 2, 2, ''], `${nome}: conta`); igual(retrato(w.eu), antes, `${nome}: sem tocar no projeto`); const r = await w.nov.trazer(w.eu, e.novo); igual([r.ok, versao(w.eu), ler(w.eu, 'app.txt'), ler(w.eu, 'velho.txt'), g(w.eu, 'status', '--porcelain')], [true, nova, 'b\n', 'ENOENT', ''], `${nome}: atualiza`); w.fim();
    }
  },
  /** Endereços: o que é de internet, o que aparece na tela e o que é do GitHub. */
  async enderecos() {
    const l = (u, p) => { const r = lerRemoto(u, p); return r && [r.lugar, r.github]; };
    for (const [u, q] of [['https://github.com/ana/loja.git', ['github.com/ana/loja', 'ana/loja']], ['https://ana:chave@github.com/ana/loja/', ['github.com/ana/loja', 'ana/loja']], ['git@github.com:ana/loja.git', ['github.com/ana/loja', 'ana/loja']], ['ssh://git@ssh.github.com:443/ana/loja.git', ['ssh.github.com:443/ana/loja', 'ana/loja']], ['https://gitlab.com/grupo/sub/loja.git', ['gitlab.com/grupo/sub/loja', '']], ['git@bitbucket.org:time/loja.git', ['bitbucket.org/time/loja', '']], ['https://github.com.mau.test/ana/loja', ['github.com.mau.test/ana/loja', '']],
      ['https://github.com/ana/lo%ja', ['github.com/ana/lo%ja', '']], ['ext::sh -c x', null], ['ext::touch%20x', null], ['file:///casa/loja', null], ['http://github.com/ana/loja', null], ['git://github.com/ana/loja', null], ['../loja.git', null], ['/casa/loja.git', null], ['C:/casa/loja', null], ['C:\\casa\\loja', null], ['-oProxyCommand=x:y', null], ['ssh://-oProxyCommand=x/y', null], ['', null], [undefined, null], ['https://', null], ['https://github.com/', null]]) igual(l(u), q, `endereço ${u}`);
    igual(bibliotecas(['package.json', 'apps/web/pnpm-lock.yaml', 'node_modules/x/package.json', 'src/package.json.ts', 'requirements-dev.txt', 'README.md'].map((f) => ({ f }))), ['package.json', 'apps/web/pnpm-lock.yaml', 'requirements-dev.txt'], 'onde as bibliotecas ficam escritas');
  },
  /** O que não tem para onde olhar fica quieto; o que sumiu de lá é dito. */
  async semlugar() {
    const w = mundo(); g(w.eu, 'checkout', '-q', '-b', 'so-aqui'); let e = await w.nov.olhar(w.eu, { forca: true }); igual([e.tem, e.sumiu, e.quantas], [true, true, 0], 'ramo que só existe aqui'); g(w.eu, 'checkout', '-q', '--detach'); igual((await w.nov.olhar(w.eu, { forca: true })).tem, false, 'fora de um ramo');
    g(w.eu, 'checkout', '-q', 'main'); g(w.eu, 'remote', 'remove', 'origin'); igual((await w.nov.olhar(w.eu, { forca: true })).tem, false, 'sem endereço'); const v = path.join(w.casa, 'vazio'); fs.mkdirSync(v); igual((await w.nov.olhar(v, { forca: true })).tem, false, 'sem Git'); g(v, 'init', '-q'); igual((await w.nov.olhar(v, { forca: true })).tem, false, 'sem nenhuma versão'); w.fim();
  },
  /** O ramo daqui tem outro nome lá, e o repositório tem outro apelido: segue o que o Git do projeto diz. */
  async apelido() {
    const w = mundo(); g(w.bia, 'checkout', '-q', '-b', 'obra/nova'); grava(w.bia, { 'app.txt': 'obra\n' }, 'Obra'); g(w.bia, 'push', '-q', '-u', 'origin', 'obra/nova'); g(w.eu, 'remote', 'rename', 'origin', 'casa'); g(w.eu, 'fetch', '-q', 'casa'); g(w.eu, 'checkout', '-q', '-b', 'minha', '--track', 'casa/obra/nova');
    grava(w.bia, { 'app.txt': 'obra 2\n' }, 'Obra dois'); g(w.bia, 'push', '-q'); const e = await w.nov.olhar(w.eu); igual([e.ramo, e.la, e.quantas], ['minha', 'obra/nova', 1], 'olha o ramo certo'); await w.nov.trazer(w.eu, e.novo); igual([ler(w.eu, 'app.txt'), versao(w.eu, 'refs/remotes/casa/obra/nova')], ['obra 2\n', e.novo], 'e atualiza o certo'); w.fim();
  },
  /** Repositório fechado: não pergunta senha, não trava, e a chave do endereço não aparece em lugar nenhum. */
  async fechado() {
    const w = mundo(), pedidos = [], srv = http.createServer((q, r) => { pedidos.push(q.headers.authorization ?? ''); r.writeHead(401, { 'WWW-Authenticate': 'Basic realm="x"' }); r.end(); }); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const porta = srv.address().port;
    const nov = criarNovidades({ DATA: w.DATA, nucleo: w.m.f.nucleo, protocolos: ['http'], folga: 0, env: () => ({ ...process.env, HOME: w.casa, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(w.casa, 'nada') }) }); g(w.eu, 'config', 'remote.origin.url', `http://ana:chave-secreta@127.0.0.1:${porta}/ana/loja.git`);
    const t = Date.now(), e = await nov.olhar(w.eu); igual([e.tem, e.fechado, e.lugar, e.quantas], [true, true, `127.0.0.1:${porta}/ana/loja`, 0], 'volta como fechado'); ok(Date.now() - t < 15000, 'sem ficar esperando'); ok(pedidos.some(Boolean), 'usou a chave que o endereço tem'); ok(!JSON.stringify(e).includes('chave-secreta'), 'a chave não vai para a tela');
    const disco = []; const anda = (d) => { for (const x of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, x.name); if (x.isDirectory()) anda(p); else if (fs.readFileSync(p).includes('chave-secreta')) disco.push(p); } }; anda(w.DATA); igual(disco, [], 'nem para o disco do trama');
    g(w.eu, 'config', 'remote.origin.url', `http://127.0.0.1:${porta}/ana/loja.git`); g(w.eu, 'config', 'credential.username', 'ana-do-trabalho'); g(w.eu, 'config', 'core.sshCommand', 'ssh -i chave'); fs.writeFileSync(path.join(w.casa, 'guarda.sh'), `#!/bin/sh\n[ "$1" = get ] && cat > '${path.join(w.casa, 'pedido')}'\nexit 0\n`, { mode: 0o755 });
    if (!WIN) { const comAjuda = criarNovidades({ DATA: path.join(w.casa, 'd3'), nucleo: w.m.f.nucleo, protocolos: ['http'], folga: 0, env: () => ({ ...process.env, HOME: w.casa, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(w.casa, 'geral') }) }); fs.writeFileSync(path.join(w.casa, 'geral'), `[credential]\n\thelper = ${path.join(w.casa, 'guarda.sh')}\n`); const p = await comAjuda.olhar(w.eu); ok(/username=ana-do-trabalho/.test(ler(w.casa, 'pedido')), 'pede a senha da conta que o projeto usa'); igual([p.fechado, p.propria, /git pull no terminal do projeto/.test(p.erro)], [true, true, true], 'projeto com chave só dele: diz o caminho'); comAjuda.fechar(); }
    srv.close(); srv.closeAllConnections(); const f = await nov.olhar(w.eu); igual([f.semRede, /^Sem ligação com 127\.0\.0\.1:\d+\. /.test(f.erro)], [true, true], 'servidor fora do ar'); nov.fechar(); w.fim();
  },
  /** Sem internet, o que já tinha chegado continua valendo; e sem pressa, a mesma olhada não vai à internet de novo. */
  async semrede() {
    const w = mundo(); w.envia({ 'app.txt': 'a\n' }, 'Um'); const e = await w.nov.olhar(w.eu); igual(e.quantas, 1, 'chegou'); fs.renameSync(w.la, `${w.la}-fora`); const f = await w.nov.olhar(w.eu); igual([f.quantas, !!f.erro, f.quando], [1, true, e.quando], 'continua sabendo, com a hora de quando deu certo'); fs.renameSync(`${w.la}-fora`, w.la);
    const nov = criarNovidades({ DATA: path.join(w.casa, 'd2'), nucleo: w.m.f.nucleo, protocolos: ['file'], folga: 60000 }), x = await nov.olhar(w.eu); igual(x.quantas, 1, 'primeira vez'); w.envia({ 'app.txt': 'b\n' }, 'Dois'); igual((await nov.olhar(w.eu)).quantas, 1, 'olhou agora há pouco: vale a de antes'); igual((await nov.olhar(w.eu, { forca: true })).quantas, 2, 'a pessoa pediu: olha');
    g(w.eu, 'pull', '-q'); igual([(await nov.olhar(w.eu)).jeito, (await nov.olhar(w.eu)).quantas], ['em-dia', 0], 'atualizou pelo terminal: a conta acompanha, sem internet'); nov.fechar(); w.fim();
  },
  /** Dois pedidos ao mesmo tempo viram uma olhada; o repositório do trama estragado é refeito; e a lista velha não atualiza. */
  async juntos() {
    const w = mundo(); w.envia({ 'app.txt': 'a\n' }, 'Um'); const [a, b] = await Promise.all([w.nov.olhar(w.eu), w.nov.olhar(w.eu, { forca: true })]); ok(a === b, 'uma olhada só'); const casa = path.join(w.DATA, 'novidades', fs.readdirSync(path.join(w.DATA, 'novidades'))[0]);
    fs.writeFileSync(path.join(casa, 'HEAD'), 'lixo'); fs.rmSync(path.join(casa, 'refs'), { recursive: true, force: true }); const c = await w.nov.olhar(w.eu, { forca: true }); igual([c.quantas, c.erro ?? ''], [1, ''], 'estragou: começa outro');
    w.envia({ 'app.txt': 'b\n' }, 'Dois'); await w.nov.olhar(w.eu, { forca: true }); ok(/A lista de novidades mudou/.test(await deu(w.nov.trazer(w.eu, c.novo))), 'o clique vale para o que estava na tela'); w.fim();
  },
  /** O que guarda segredo não entra no histórico quando a pessoa manda gravar e atualizar. */
  async segredo() {
    const w = mundo(); w.envia({ 'app.txt': 'a\n' }, 'Um'); poe(w.eu, { 'app.txt': 'meu\n', '.env': 'CHAVE=1\n' }); const e = await w.nov.olhar(w.eu), cabeca = versao(w.eu); ok(/^Parei: \.env parece guardar chaves/.test(await deu(w.nov.trazer(w.eu, e.novo, { gravar: true }))), 'para e diz qual'); igual([versao(w.eu), g(w.eu, 'status', '--porcelain')], [cabeca, ' M app.txt\n?? .env\n'], 'nada mudou'); w.fim();
  },
  /** Os dois mexeram no mesmo lugar: um agente junta na cópia dele, e o projeto só muda quando a pessoa aprova. */
  async agente() {
    const w = mundo({ arqs: { 'preco.txt': 'um\ndois\n' } }), nova = w.envia({ 'app.txt': 'de lá\ndois\ntrês\nquatro\ncinco\n', 'novo.txt': 'veio\n' }, 'Lá'); grava(w.eu, { 'app.txt': 'daqui\ndois\ntrês\nquatro\ncinco\n' }, 'Aqui'); poe(w.eu, { 'preco.txt': 'um\nmexido\n' });
    const e = await w.nov.olhar(w.eu); igual(e.jeito, 'conflito', 'bateu'); await falha(w.m.f.criar({ root: w.eu, pedido: 'x', agente: 'claude', juntar: 'origin/nao-existe' }), /não está mais no projeto/, 'versão que não veio'); await falha(w.m.f.criar({ root: w.eu, pedido: 'x', agente: 'claude', juntar: '--upload-pack=x' }), /não está mais no projeto/, 'nome que é uma ordem');
    igual(w.m.f.lista().length, 0, 'e nenhuma tarefa sobra'); const { ramo } = await w.nov.preparar(w.eu, { gravar: true }); igual([ramo, g(w.eu, 'status', '--porcelain'), g(w.eu, 'log', '-1', '--format=%s').trim(), ler(w.eu, 'app.txt').split('\n')[0]], ['origin/main', '', 'Minhas mudanças, antes de atualizar', 'daqui'], 'o que ela mexeu vira uma versão, e nada mais muda');
    const minha = versao(w.eu), t = await w.m.f.criar({ root: w.eu, pedido: 'Junte as novidades com o que eu fiz.', agente: 'claude', juntar: ramo }); igual(t.vinda, nova, 'a tarefa sabe que versão está juntando');
    await w.m.ate(t.id, (x) => x.atividade === 'parado', 'o agente resolve'); const copia = w.m.copia(t.id), pedido = ler(copia, '.trama', 'pedido.md');
    ok(/^Junte as novidades com o que eu fiz\.\n\nAs novidades do repositório já estão nesta pasta, juntas com o que o projeto tinha\./.test(pedido) && /\n- app\.txt\n/.test(pedido) && /mantendo o que as duas mudanças queriam fazer/.test(pedido) && !/novo\.txt|preco\.txt/.test(pedido), 'o pedido diz onde as duas bateram, e só isso', pedido);
    igual([ler(copia, 'app.txt'), ler(copia, 'novo.txt'), ler(copia, 'preco.txt')], ['daqui\nde lá\ndois\ntrês\nquatro\ncinco\n', 'veio\n', 'um\nmexido\n'], 'a cópia tem os dois lados'); igual([versao(w.eu), ler(w.eu, 'novo.txt')], [minha, 'ENOENT'], 'e o projeto só muda quando a pessoa aprovar');
    const r = await w.m.f.juntar(t.id); igual([r.ok, ler(w.eu, 'app.txt'), ler(w.eu, 'novo.txt'), g(w.eu, 'status', '--porcelain')], [true, 'daqui\nde lá\ndois\ntrês\nquatro\ncinco\n', 'veio\n', ''], 'aprovou: o projeto fica com tudo');
    const d = await w.nov.olhar(w.eu, { forca: true }); igual([d.jeito, d.quantas, d.minhas > 0], ['em-dia', 0, true], 'e o trama vê que está em dia'); w.fim();
  },
  /** Os outros programas leem os ganchos de dentro da cópia: o arquivo deles nunca fica com as marcas, e quem resolve sabe. */
  async ganchos() {
    const H = '.cursor/hooks.json', gancho = (x) => `${JSON.stringify({ version: 1, hooks: { stop: [{ command: x }] } }, null, 2)}\n`, w = mundo({ arqs: { [H]: gancho('echo um') } }); w.envia({ [H]: gancho('echo de-la') }, 'Lá'); grava(w.eu, { [H]: gancho('echo daqui') }, 'Aqui');
    await w.nov.olhar(w.eu); const { ramo } = await w.nov.preparar(w.eu), t = await w.m.f.criar({ root: w.eu, pedido: 'Junte.', agente: 'cursor', juntar: ramo }); await w.m.ate(t.id, (x) => x.confianca, 'a pasta traz ordens: quem confia é a pessoa'); w.m.terminais[t.id].write('a'); await w.m.ate(t.id, (x) => x.atividade === 'parado', 'o Cursor avisa o trama'); const copia = w.m.copia(t.id);
    ok(!/<{7}/.test(ler(copia, H)) && JSON.parse(ler(copia, H)).hooks.stop.some((x) => x.command === 'echo daqui'), 'o arquivo de ganchos continua inteiro'); ok(/não dá para misturar[\s\S]*\.cursor\/hooks\.json \(ficou a que o projeto tinha\)/.test(ler(copia, '.trama', 'pedido.md')), 'e o pedido conta qual ficou');
    const r = await w.m.f.juntar(t.id), aviso = w.m.perguntas.at(-1)?.detalhe ?? ''; ok(r.ok && /a novidade do repositório não se misturou em \.cursor\/hooks\.json\. Fica o que o projeto já tinha/.test(aviso), 'antes de juntar, a pessoa fica sabendo', aviso); ok(/echo daqui/.test(ler(w.eu, H)) && !/TRAMA_SINAL|<{7}/.test(ler(w.eu, H)), 'e nada do trama entra no projeto', ler(w.eu, H)); w.fim();
  },
  /** Sem nada em comum: o trama diz para clonar de novo, e não oferece juntar. */
  async soltas() {
    const w = mundo(); g(w.bia, 'checkout', '-q', '--orphan', 'outra'); grava(w.bia, { 'app.txt': 'outro começo\n' }, 'Outro começo'); g(w.bia, 'push', '-q', '-f', 'origin', 'HEAD:main');
    const e = await w.nov.olhar(w.eu, { forca: true }); igual([e.jeito, e.soltas], ['refeito', true], 'conta'); await falha(w.nov.preparar(w.eu), /não tem nada em comum/, 'e não manda agente'); w.fim();
  },
  /** O comando que instala as bibliotecas sai dos arquivos do projeto, nunca do que está escrito neles. */
  async instalar() {
    const { instalador, linha } = require('../electron/rodar.cjs'), d = (arqs) => { const p = fs.mkdtempSync(path.join(T, 'inst-')); poe(p, arqs); return p; }, tem = () => true, falta = () => false;
    igual([[{ 'package.json': '{}' }, tem], [{ 'package.json': '{}', 'pnpm-lock.yaml': '' }, tem], [{ 'package.json': '{}', 'pnpm-lock.yaml': '' }, falta], [{ 'package.json': '{}', 'yarn.lock': '' }, tem], [{ 'package.json': '{}', 'bun.lock': '' }, tem], [{ 'uv.lock': '' }, tem], [{ 'requirements.txt': '' }, tem], [{ 'pubspec.yaml': '' }, tem], [{ 'leia.txt': '' }, tem]].map(([a, x]) => instalador(d(a), x)),
      ['npm install', 'pnpm install', 'npm install', 'yarn install', 'bun install', 'uv sync', 'pip install -r requirements.txt', 'flutter pub get', ''], 'um por gerenciador'); ok(/^npm install/.test(linha({ comando: 'npm install' }, false)), 'e cabe na linha do terminal', linha({ comando: 'npm install' }, false));
  },
  /** A pasta aberta é uma parte do repositório, e o que sobrou de projetos apagados sai. */
  async parte() {
    const w = mundo({ arqs: { 'apps/web/a.txt': 'a\n' } }); w.envia({ 'apps/web/a.txt': 'b\n', 'app.txt': 'z\n' }, 'Os dois'); const sub = path.join(w.eu, 'apps', 'web'), e = await w.nov.olhar(sub); igual([e.quantas, e.total, e.prefixo], [1, 2, 'apps/web/'], 'olha o repositório inteiro, e diz que pedaço está aberto'); await w.nov.trazer(sub, e.novo); igual([ler(sub, 'a.txt'), ler(w.eu, 'app.txt')], ['b\n', 'z\n'], 'atualiza inteiro');
    w.envia({ 'app.txt': 'y\n' }, 'Mais'); await w.nov.olhar(w.eu); igual(fs.readdirSync(path.join(w.DATA, 'novidades')).length, 1, 'tem um'); await w.nov.varrer(); igual(fs.readdirSync(path.join(w.DATA, 'novidades')).length, 1, 'o projeto existe: fica'); fs.renameSync(w.eu, `${w.eu}-foi`); await w.nov.varrer(); igual(fs.readdirSync(path.join(w.DATA, 'novidades')), [], 'o projeto sumiu: sai'); w.fim();
  },
});
void dorme; void falha;
