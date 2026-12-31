// Novidades do repositório (0.46): nada da pessoa se perde. Os casos em que atualizar, trocar de histórico ou aprovar uma junção poderia
// apagar um arquivo que só ela tem, sair da pasta do projeto ou deixar tudo pela metade. Uso: node tests/novidades-guarda-0.46.cjs [parte]
const { WIN, fs, path, g, ok, dorme, falha, rodar } = require('./apoio/motor-frota.cjs'), { execFileSync } = require('node:child_process');
const { igual, poe, ler, versao, grava, pasta, mundo, deu, criarNovidades } = require('./apoio/repo-da-internet.cjs');

const ignora = (dir, f) => fs.appendFileSync(path.join(dir, '.git', 'info', 'exclude'), `${f}\n`);
/** O que há na pasta e como o Git vê: serve para provar que tudo voltou. */
const foto = (w) => [pasta(w.eu), g(w.eu, 'status', '--porcelain', '-uall'), versao(w.eu), g(w.eu, 'ls-files', '-s'), fs.existsSync(path.join(w.eu, '.git', 'index.lock'))];
/** Um agente que faz isto na cópia e para. */
async function tarefa(w, faz, pedido = 'Trabalho') { const t = await w.m.f.criar({ root: w.eu, pedido, agente: 'claude' }); await w.m.ate(t.id, (x) => x.atividade === 'parado', 'o agente termina'); await dorme(400); await faz(w.m.copia(t.id)); w.m.f.tocou(t.id); return t.id; }

/** Um programa que a pessoa pôs no Git dela (0.47.1): vale em todo projeto. O que vem escrito num projeto não roda (git-seguro). */
const daPessoa = (w, smudge) => { const f = w.m.gitDela; for (const [k, v] of [['clean', 'cat'], ['smudge', smudge], ['required', 'true']]) g(w.casa, 'config', '--file', f, `filter.grande.${k}`, v); };

rodar({
  /** O arquivo saiu do histórico e continua no computador da pessoa: é dela, e fica. Vale para atualizar, para a troca e para aprovar uma tarefa. */
  async sobra() {
    const sai = (dir) => { g(dir, 'rm', '-q', '--cached', 'config.local.txt'); ignora(dir, 'config.local.txt'); poe(dir, { 'config.local.txt': 'só existe aqui\n' }); };
    for (const caso of ['reto', 'troca', 'tarefa']) {
      const w = mundo({ arqs: { 'config.local.txt': 'exemplo\n' } }), f = path.join(w.eu, 'config.local.txt'), longe = path.join(w.casa, 'guardado'); let vai;
      if (caso === 'tarefa') { const id = await tarefa(w, (c) => fs.rmSync(path.join(c, 'config.local.txt'))); vai = () => w.m.f.juntar(id); }
      else { if (caso === 'troca') w.vaiSumir(); w.envia({ 'config.local.txt': null }, 'Para de guardar o config', ...(caso === 'troca' ? ['--force'] : [])); const e = await w.nov.olhar(w.eu, { forca: true }); vai = () => w.nov.trazer(w.eu, e.novo); }
      sai(w.eu); const antes = foto(w); await falha(vai(), /tira config\.local\.txt do projeto, e o seu está fora do histórico: ele sumiria\. Guarde em outro lugar/, `${caso}: recusa e diz o que fazer`); igual(foto(w), antes, `${caso}: nada mudou`);
      fs.renameSync(f, longe); igual((await vai()).ok, true, `${caso}: guardou, e entra`); fs.renameSync(longe, f); igual([ler(f), g(w.eu, 'status', '--porcelain')], ['só existe aqui\n', ''], `${caso}: e o dela volta para o lugar`); w.fim();
    }
  },
  /** Uma pasta do projeto foi para outro disco, e no lugar dela ficou um atalho: o que está do outro lado não é apagado. */
  async atalho() {
    for (const caso of ['reto', 'troca', 'tarefa']) {
      const w = mundo({ arqs: { 'videos/a.mp4': 'vídeo a\n', 'videos/b.mp4': 'vídeo b\n' } }), hd = path.join(w.casa, 'HD'), muda = () => { fs.mkdirSync(hd); fs.renameSync(path.join(w.eu, 'videos'), path.join(hd, 'videos')); fs.symlinkSync(path.join(hd, 'videos'), path.join(w.eu, 'videos'), 'junction'); }; let r;
      if (caso === 'tarefa') { const id = await tarefa(w, (c) => fs.rmSync(path.join(c, 'videos', 'a.mp4'))); muda(); r = await deu(w.m.f.juntar(id)); }
      else { if (caso === 'troca') w.vaiSumir(); w.envia({ 'videos/a.mp4': null }, 'Tira o vídeo', ...(caso === 'troca' ? ['--force'] : [])); const e = await w.nov.olhar(w.eu, { forca: true }); muda(); r = await deu(w.nov.trazer(w.eu, e.novo)); }
      igual([ler(hd, 'videos/a.mp4'), ler(hd, 'videos/b.mp4'), fs.lstatSync(path.join(w.eu, 'videos')).isSymbolicLink()], ['vídeo a\n', 'vídeo b\n', true], `${caso}: nada é apagado fora do projeto (${r || 'atualizou'})`); w.fim();
    }
    if (!WIN) { // o atalho é do repositório, e nesta versão vira uma pasta de verdade: entra normal
      const w = mundo(); fs.mkdirSync(path.join(w.bia, 'real')); fs.writeFileSync(path.join(w.bia, 'real/x.txt'), 'x\n'); fs.symlinkSync('real', path.join(w.bia, 'liga')); g(w.bia, 'add', '-A'); g(w.bia, 'commit', '-q', '-m', 'Atalho'); g(w.bia, 'push', '-q'); await w.nov.trazer(w.eu, (await w.nov.olhar(w.eu, { forca: true })).novo);
      fs.unlinkSync(path.join(w.bia, 'liga')); fs.mkdirSync(path.join(w.bia, 'liga')); fs.writeFileSync(path.join(w.bia, 'liga/y.txt'), 'y\n'); g(w.bia, 'add', '-A'); g(w.bia, 'commit', '-q', '-m', 'Vira pasta'); g(w.bia, 'push', '-q'); const e = await w.nov.olhar(w.eu, { forca: true }), r = await deu(w.nov.trazer(w.eu, e.novo)); igual([r, ler(w.eu, 'liga/y.txt'), ler(w.eu, 'real/x.txt')], ['', 'y\n', 'x\n'], 'atalho do repositório vira pasta'); w.fim();
    }
    { // a novidade muda um arquivo que está atrás do atalho: nada começa, e a pessoa sabe por quê
      const w = mundo({ arqs: { 'videos/a.mp4': 'vídeo a\n' } }), hd = path.join(w.casa, 'HD'); w.envia({ 'videos/a.mp4': 'vídeo novo\n' }, 'Troca o vídeo'); const e = await w.nov.olhar(w.eu, { forca: true }); fs.mkdirSync(hd); fs.renameSync(path.join(w.eu, 'videos'), path.join(hd, 'videos')); fs.symlinkSync(path.join(hd, 'videos'), path.join(w.eu, 'videos'), 'junction');
      const r = await deu(w.nov.trazer(w.eu, e.novo)); ok(/videos é um atalho para outra pasta/.test(r), `muda: explica: ${r}`); igual([ler(hd, 'videos/a.mp4'), fs.lstatSync(path.join(w.eu, 'videos')).isSymbolicLink(), versao(w.eu)], ['vídeo a\n', true, e.aqui], 'muda: tudo como estava'); w.fim();
    }
  },
  /** Um repositório feito para enganar diz que tinha "../fora.txt" e tirou. O caminho que vem de lá não apaga nada fora da pasta. */
  async fora() {
    const cru = (dir, args, input) => execFileSync('git', args, { cwd: dir, input, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@x', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@x' } }).toString().trim();
    for (const troca of [false, true]) {
      const w = mundo({ arqs: { '.gitignore': 'fora.txt\n' } }), limpa = cru(w.bia, ['rev-parse', 'HEAD^{tree}']), base = execFileSync('git', ['cat-file', 'tree', limpa], { cwd: w.bia }), blob = cru(w.bia, ['hash-object', '-w', '--stdin'], 'qualquer\n'); let v1;
      try { const arvore = (x) => cru(w.bia, ['hash-object', '-w', '-t', 'tree', '--literally', '--stdin'], x), folha = arvore(Buffer.concat([Buffer.from('100644 fora.txt\0'), Buffer.from(blob, 'hex')])); v1 = cru(w.bia, ['commit-tree', arvore(Buffer.concat([Buffer.from('40000 ..\0'), Buffer.from(folha, 'hex'), base])), '-p', 'HEAD', '-m', 'Versão 1']); } catch { console.log('  (este Git não deixa montar o repositório de mentira: parte "fora" pulada)'); w.fim(); return; }
      const v2 = cru(w.bia, ['commit-tree', limpa, '-p', troca ? 'HEAD' : v1, '-m', 'Versão 2']); g(w.bia, 'push', '-q', '--force', 'origin', `${v1}:refs/heads/main`); g(w.eu, 'fetch', '-q'); fs.writeFileSync(path.join(w.eu, '.git', 'refs', 'heads', 'main'), `${v1}\n`);
      g(w.bia, 'push', '-q', '--force', 'origin', `${v2}:refs/heads/main`); fs.writeFileSync(path.join(w.casa, 'fora.txt'), 'documento da pessoa\n'); const e = await w.nov.olhar(w.eu, { forca: true }); await deu(w.nov.trazer(w.eu, e.novo));
      igual(ler(w.casa, 'fora.txt'), 'documento da pessoa\n', `${troca ? 'troca' : 'reto'}: o que está fora do projeto fica`); w.fim();
    }
  },
  /** Um programa segura o arquivo que devia sair: a atualização vale, e a pessoa fica sabendo qual sobrou. */
  async preso() {
    if (WIN || process.getuid?.() !== 0) return; const w = mundo({ arqs: { 'sai.txt': 'vai sair\n' } }), f = path.join(w.eu, 'sai.txt'); w.envia({ 'sai.txt': null, 'app.txt': 'novo\n' }, 'Tira'); const e = await w.nov.olhar(w.eu);
    try { execFileSync('chattr', ['+i', f], { stdio: 'ignore' }); } catch { console.log('  (sem como prender um arquivo aqui: parte "preso" pulada)'); w.fim(); return; }
    let r; try { r = await w.nov.trazer(w.eu, e.novo); } finally { execFileSync('chattr', ['-i', f]); } igual([r.ok, r.presos, ler(w.eu, 'app.txt')], [true, ['sai.txt'], 'novo\n'], 'diz qual não saiu'); w.fim();
  },
  /** Histórico refeito, e uma pasta que o Git ignora está no lugar de um arquivo novo (ou o contrário): recusa, e nada some. */
  async pastas() {
    const G = '*.sqlite\n', casos = {
      'pasta ignorada vira arquivo': [{ 'dados/clientes.csv': 'só aqui\n' }, 'dados/clientes.csv', { '.gitignore': G, dados: 'arquivo\n' }],
      'arquivo ignorado vira pasta': [{ dados: 'só aqui\n' }, 'dados', { '.gitignore': G, 'dados/x.txt': 'pasta\n' }],
      'pasta do projeto vira arquivo': [{ 'banco/clientes.sqlite': 'só aqui\n' }, 'banco/clientes.sqlite', { 'banco/leia.txt': null }, { banco: 'arquivo\n' }],
      'pasta de dentro vira arquivo': [{ 'src/cache/local.sqlite': 'só aqui\n' }, 'src/cache/local.sqlite', { 'src/cache/a.js': null }, { 'src/cache': 'arquivo\n' }],
      'o próprio arquivo': [{ dados: 'só aqui\n' }, 'dados', { '.gitignore': G, dados: 'de lá\n' }],
    };
    await Promise.all(Object.entries(casos).map(async ([nome, [meu, f, la, depois]]) => {
      const w = mundo({ arqs: { '.gitignore': `dados\ndados/\n${G}`, 'banco/leia.txt': 'leia\n', 'src/cache/a.js': 'a\n' } }); w.vaiSumir(); poe(w.eu, meu); poe(w.bia, la); if (depois) { fs.rmSync(path.join(w.bia, path.posix.dirname(Object.keys(la)[0])), { recursive: true, force: true }); poe(w.bia, depois); } w.envia({}, 'No lugar', '--force');
      const e = await w.nov.olhar(w.eu, { forca: true }), antes = foto(w), r = await deu(w.nov.trazer(w.eu, e.novo)); ok(/fora do histórico/.test(r) && r.includes(f.split('/')[0]), `${nome}: recusa e diz qual: ${r}`); igual(foto(w), antes, `${nome}: nada mudou`); w.fim();
    }));
  },
  /** O que a pessoa separou para gravar (git add) e só existe ali continua separado depois da troca. */
  async separado() {
    const w = mundo(); w.vaiSumir(); const nova = w.envia({ 'novo.txt': 'n\n' }, 'No lugar', '--force'); poe(w.eu, { 'outro.txt': 'versão separada\n', 'meu.txt': 'novo\n' }); g(w.eu, 'add', '-A'); poe(w.eu, { 'outro.txt': 'outro\n' });
    const e = await w.nov.olhar(w.eu, { forca: true }); igual((await w.nov.trazer(w.eu, e.novo)).ok, true, 'troca'); igual([versao(w.eu), g(w.eu, 'show', ':outro.txt').replace(/\r/g, ''), g(w.eu, 'show', ':meu.txt').replace(/\r/g, '')], [nova, 'versão separada\n', 'novo\n'], 'e o que estava separado continua'); w.fim();
  },
  /** Só mudou a letra maiúscula do nome: não é um arquivo fora do histórico. (No Windows e no Mac, os dois nomes são o mesmo arquivo.) */
  async maiuscula() {
    const w = mundo({ arqs: { 'LEIA.md': 'leia\n' } }); w.vaiSumir(); g(w.bia, 'mv', 'LEIA.md', 'leia.md'); const nova = w.envia({ 'b.txt': 'b\n' }, 'Só muda a maiúscula', '--force'), e = await w.nov.olhar(w.eu, { forca: true });
    igual([await deu(w.nov.trazer(w.eu, e.novo)), versao(w.eu), ler(w.eu, 'leia.md'), g(w.eu, 'status', '--porcelain')], ['', nova, 'leia\n', ''], 'troca'); w.fim();
  },
  /** A atualização cai no meio: um programa do projeto falha, outro segura o índice, o Git morre, falta espaço. Tudo volta a ser o que era. */
  async meio() {
    if (WIN) return; const velho = 'foto velha\n'.repeat(3000), novo = 'FOTO NOVA!\n'.repeat(9000);
    const casos = { 'um programa falha': '', 'o Git morre no meio': 'morre', 'outro programa está com o Git na volta': 'lock', 'um arquivo ficou pela metade': 'metade', 'um arquivo ficou vazio': 'vazio', 'com as quebras de linha do Windows': 'crlf' };
    await Promise.all(Object.entries(casos).flatMap(([nome, jeito]) => [false, true].map(async (troca) => {
      const w = mundo({ arqs: { '.gitattributes': '*.psd filter=grande\n*.bin -text\n', 'a.txt': 'a velho\n', 'b.bin': velho, 'crlf.txt': 'a\r\nb\r\n', 'foto.psd': 'foto velha\n', 'sai/x.txt': 'x\n', 'vira': 'arquivo\n', 'z.txt': 'z velho\n' } }); if (troca) w.vaiSumir();
      fs.rmSync(path.join(w.bia, 'vira')); w.envia({ 'a.txt': 'a NOVO\n', 'b.bin': novo, 'c/novo.txt': 'novo\n', 'c/crlf.txt': 'n\r\n', 'crlf.txt': 'a\r\nB\r\n', 'foto.psd': 'foto NOVA\n', 'sai/x.txt': null, 'vira/y.txt': 'y\n', 'z.txt': 'z NOVO\n' }, 'Tudo', ...(troca ? ['--force'] : []));
      daPessoa(w, `x=$(cat); case "$x" in *NOVA*) ${jeito === 'morre' ? 'kill -9 $PPID' : 'echo "sem internet" >&2; exit 1'};; esac; echo "$x"`);
      if (jeito === 'crlf') { g(w.eu, 'config', 'core.autocrlf', 'true'); g(w.eu, 'read-tree', '--empty'); g(w.eu, 'reset', '-q', '--hard'); }
      poe(w.eu, { 'meu.txt': 'meu\n' }); await w.nov.olhar(w.eu, { forca: true }); const antes = foto(w), nu = w.m.f.nucleo, trava = path.join(w.eu, '.git', 'index.lock'); let tinha = '';
      const git = async (b, a, o) => { const anda = a.includes('merge') || a.includes('reset'); try { return await nu.git(b, a, o); } finally { if (anda) tinha = ler(w.eu, 'a.txt'); if (anda && jeito === 'lock') { fs.writeFileSync(trava, ''); setTimeout(() => fs.rmSync(trava, { force: true }), 700); } if (anda && /metade|vazio/.test(jeito)) fs.writeFileSync(path.join(w.eu, 'b.bin'), jeito === 'vazio' ? '' : novo.slice(0, 5000)); } };
      const nov = criarNovidades({ DATA: path.join(w.casa, 'd2'), nucleo: { ...nu, git }, protocolos: ['file'], folga: 0 }), e = await nov.olhar(w.eu, { forca: true }), r = await deu(nov.trazer(w.eu, e.novo)); await dorme(jeito === 'lock' ? 800 : 0);
      const q = `${nome}, ${troca ? 'troca' : 'reto'}`; igual(tinha.replace('\r', ''), 'a NOVO\n', `${q}: a prova vale, o Git já tinha mudado um arquivo`); ok(/O projeto continua como estava/.test(r) && !/Command failed|aberto em outro/.test(r), `${q}: conta o que houve: ${r}`); igual(foto(w), antes, `${q}: tudo volta`);
      fs.rmSync(w.m.gitDela); const e2 = await nov.olhar(w.eu, { forca: true }); igual([e2.mexidos, (await nov.trazer(w.eu, e2.novo)).ok, ler(w.eu, 'foto.psd').replace('\r', '')], [[], true, 'foto NOVA\n'], `${q}: e na segunda vez entra`); nov.fechar(); w.fim();
    })));
  },
  /** O que não dá para voltar é dito pelo nome. */
  async naovolta() {
    if (WIN) return; const w = mundo({ arqs: { '.gitattributes': '*.psd filter=grande\n', 'a.txt': 'a velho\n', 'foto.psd': 'foto velha\n', 'z.txt': 'z velho\n' } }); w.envia({ 'a.txt': 'a NOVO\n', 'foto.psd': 'foto NOVA\n', 'z.txt': 'z NOVO\n' }, 'Tudo');
    daPessoa(w, 'exit 1'); const e = await w.nov.olhar(w.eu, { forca: true }), r = await deu(w.nov.trazer(w.eu, e.novo));
    ok(/Confira no projeto: foto\.psd\./.test(r) && !/a\.txt/.test(r), `diz qual: ${r}`); igual([ler(w.eu, 'a.txt'), ler(w.eu, 'z.txt')], ['a velho\n', 'z velho\n'], 'e o resto volta'); w.fim();
  },
});
void falha; void grava;
