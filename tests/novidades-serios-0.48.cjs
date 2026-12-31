// Os defeitos sérios que a revisão das novidades achou, consertados na 0.48: cada parte falhava antes do conserto.
// Motor e Git de verdade; a "internet" é um repositório nesta máquina. Uso: node tests/novidades-serios-0.48.cjs [parte]
const { WIN, fs, path, g, ok, dorme, rodar } = require('./apoio/motor-frota.cjs');
const { semChave } = require('../electron/novidades.cjs'), http = require('node:http');
const { igual, poe, ler, versao, grava, mundo, deu } = require('./apoio/repo-da-internet.cjs');

rodar({
  /** Refizeram o histórico lá, sem o que a pessoa já tinha enviado: a tela conta o que sai, e um ramo guarda. */
  async guarda() {
    const w = mundo(), comeco = versao(w.eu); poe(w.eu, { 'relatorio.txt': 'da Ana\n' }); g(w.eu, 'add', '-A'); g(w.eu, 'commit', '-qm', 'Relatório da Ana'); g(w.eu, 'push', '-q', 'origin', 'main'); const dela = versao(w.eu); await w.nov.olhar(w.eu, { forca: true });
    g(w.bia, 'fetch', '-q'); g(w.bia, 'reset', '-q', '--hard', comeco); poe(w.bia, { 'outro.txt': 'da Bia\n' }); g(w.bia, 'add', '-A'); g(w.bia, 'commit', '-qm', 'Da Bia'); g(w.bia, 'push', '-qf', 'origin', 'HEAD:main');
    const e = await w.nov.olhar(w.eu, { forca: true }); igual([e.jeito, e.troca, e.minhas, e.saem.map((x) => x.titulo)], ['refeito', true, 1, ['Relatório da Ana']], 'diz o que sai'); ok(e.arquivos.some((x) => x.f === 'relatorio.txt' && x.st === 'D'), 'e o arquivo que sai aparece na lista');
    const r = await w.nov.trazer(w.eu, e.novo); ok(r.ok && /^trama\/guardado-main-\d{4}-/.test(r.guardado), 'conta onde guardou: ' + r.guardado); igual([versao(w.eu, r.guardado), versao(w.eu)], [dela, e.novo], 'o ramo tem a versão dela, e o projeto está na de lá'); w.fim();
  },
  /** Pediu a um agente e desistiu: a próxima olhada continua sabendo que o histórico foi refeito, e não traz de volta o que saiu. */
  async desistiu() {
    const w = mundo(), comeco = versao(w.eu); w.envia({ 'app.txt': 'chave de mentira\n' }, 'Vai sumir'); let e = await w.nov.olhar(w.eu, { forca: true }); await w.nov.trazer(w.eu, e.novo); grava(w.eu, { 'meu.txt': 'meu\n' }, 'Da Ana', 'Ana');
    g(w.bia, 'reset', '-q', '--hard', comeco); poe(w.bia, { 'outro.txt': 'no lugar\n' }); g(w.bia, 'add', '-A'); g(w.bia, 'commit', '-qm', 'No lugar'); g(w.bia, 'push', '-qf', 'origin', 'HEAD:main');
    e = await w.nov.olhar(w.eu, { forca: true }); igual([e.jeito, e.troca], ['refeito', false], 'há versão só dela: não troca sozinho'); const { ramo } = await w.nov.preparar(w.eu); igual(ramo, e.novo, 'o agente recebe a versão pelo número');
    igual((await w.nov.olhar(w.eu, { forca: true })).jeito, 'refeito', 'e a olhada seguinte não esquece'); w.fim();
  },
  /** O agente fica só com a versão que chegou: a pergunta avisa que o trabalho da pessoa sai. */
  async avisa() {
    const w = mundo(); w.envia({ 'app.txt': 'de lá\ndois\ntrês\nquatro\ncinco\n' }, 'Lá'); grava(w.eu, { 'app.txt': 'da Ana\ndois\ntrês\nquatro\ncinco\n', 'outro.txt': 'mais uma\n' }, 'Aqui', 'Ana');
    await w.nov.olhar(w.eu, { forca: true }); const { ramo } = await w.nov.preparar(w.eu); const t = await w.m.f.criar({ root: w.eu, pedido: 'Junte.', agente: 'claude', juntar: ramo }); await w.m.ate(t.id, (x) => x.atividade === 'parado', 'o agente termina'); poe(w.m.copia(t.id), { 'app.txt': 'de lá\ndois\ntrês\nquatro\ncinco\n' });
    await deu(w.m.f.juntar(t.id)); const p = w.m.perguntas.at(-1); ok(/só com a versão que chegou em app\.txt\. O que o projeto já tinha ali sai/.test(p.detalhe) && p.perigo, 'avisa: ' + p.detalhe); w.fim();
  },
  /** A chave que está no endereço não passa para outro programa, e chega ao servidor. */
  async chave() {
    const cab = (u) => semChave(u).map(([k, v]) => [k, v.replace(/Basic (.+)$/, (_m, b) => `Basic ${Buffer.from(b, 'base64')}`)]);
    igual(cab('https://ana:s%40nha@git.exemplo.test/a/b.git'), [['remote.trama.url', 'https://git.exemplo.test/a/b.git'], ['http.https://git.exemplo.test/.extraHeader', 'Authorization: Basic ana:s@nha']], 'nome e senha');
    igual(cab('https://ghp_deMentira@github.com/a/b.git')[0][1], 'https://github.com/a/b.git', 'chave no lugar do nome'); igual(cab('https://ana@git.exemplo.test/a/b.git')[1], ['credential.https://git.exemplo.test.username', 'ana'], 'nome sozinho escolhe a conta'); igual(cab('git@github.com:a/b.git'), [['remote.trama.url', 'git@github.com:a/b.git']], 'SSH fica como está');
    const veio = [], s = http.createServer((q, r) => { veio.push(q.headers.authorization ?? ''); r.writeHead(404); r.end(); }); await new Promise((r) => s.listen(0, '127.0.0.1', r));
    const w = mundo({ opcoes: { protocolos: ['http'] } }); g(w.eu, 'remote', 'set-url', 'origin', `http://ana:mentira@127.0.0.1:${s.address().port}/a/b.git`); const e = await w.nov.olhar(w.eu, { forca: true }); ok(veio.includes(`Basic ${Buffer.from('ana:mentira').toString('base64')}`), 'o servidor recebe a chave: ' + JSON.stringify(veio)); ok(!/mentira/.test(JSON.stringify([e, w.mudou])), 'e ela não vai para a tela'); s.close(); w.fim();
  },
  /** Servidor mudo: a olhada que ninguém pediu dá a vez ao clique, em vez de prender o botão. */
  async clique() {
    let mudo = true; const s = http.createServer((_q, r) => { if (!mudo) { r.writeHead(404); r.end(); } }); await new Promise((r) => s.listen(0, '127.0.0.1', r));
    const w = mundo({ opcoes: { protocolos: ['http'] } }); g(w.eu, 'remote', 'set-url', 'origin', `http://127.0.0.1:${s.address().port}/a/b.git`); const quieta = w.nov.olhar(w.eu); await dorme(1500); mudo = false; const a = Date.now(), e = await w.nov.olhar(w.eu, { forca: true });
    ok(Date.now() - a < 15000 && e.erro, `o clique responde em ${Date.now() - a} ms: ${e.erro}`); await quieta; s.closeAllConnections(); s.close(); w.fim();
  },
  /** No meio de um cherry-pick em conflito, gravar tudo levaria as marcas do conflito para o histórico. */
  async conflito() {
    const w = mundo(); g(w.eu, 'checkout', '-qb', 'lado'); grava(w.eu, { 'app.txt': 'lado\n' }, 'Lado', 'Ana'); g(w.eu, 'checkout', '-q', 'main'); grava(w.eu, { 'app.txt': 'meio\n' }, 'Meio', 'Ana'); try { g(w.eu, 'cherry-pick', 'lado'); } catch { /* conflito, de propósito */ } ok(/<{7}/.test(ler(w.eu, 'app.txt')), 'o conflito existe');
    w.envia({ 'novo.txt': 'de lá\n' }, 'Lá'); const e = await w.nov.olhar(w.eu, { forca: true }), antes = versao(w.eu); ok(/arquivo em conflito/.test(await deu(w.nov.trazer(w.eu, e.novo, { gravar: true }))), 'recusa'); igual(versao(w.eu), antes, 'e nada foi gravado'); w.fim();
  },
  /** A mesma pasta por dois caminhos entra na mesma fila. */
  async fila() {
    if (WIN) return; // lá, criar um atalho pede permissão; o caminho com a barra do Git já é conferido pelas outras partes
    const w = mundo(), atalho = `${w.eu}-atalho`, ordem = []; fs.symlinkSync(w.eu, atalho); const n = w.m.f.nucleo; await Promise.all([n.naVez(w.eu, async () => { ordem.push('a'); await dorme(200); ordem.push('A'); }), n.naVez(atalho + path.sep, async () => { ordem.push('b'); })]); igual(ordem, ['a', 'A', 'b'], 'uma por vez'); fs.unlinkSync(atalho); w.fim();
  },
});
