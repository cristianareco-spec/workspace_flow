// Projeto ao vivo (0.29): só conta mudança real de arquivo (leitura não conta) e distingue criou / mudou / removido.
const { mudanca } = require('../electron/devmap.cjs');
const r = {};
const agora = Date.now();
const cur = { vistos: new Map(), desde: agora };
const st = (mtime, size, birth = mtime, ctime = mtime) => ({ mtimeMs: mtime, size, birthtimeMs: birth, ctimeMs: ctime });
const velho = agora - 90 * 86400000;
r.leituraNaoConta = mudanca(cur, 'index.html', st(velho, 500)) === '';
r.leituraDeNovoNaoConta = mudanca(cur, 'index.html', st(velho, 500)) === '';
r.editouAntigo = mudanca(cur, 'index.html', st(agora + 1000, 520, velho)) === 'mudou';
r.mesmoEventoRepetido = mudanca(cur, 'index.html', st(agora + 1000, 520, velho)) === '';
r.criou = mudanca(cur, 'src/novo.ts', st(agora + 500, 10)) === 'criou';
r.depoisMudou = mudanca(cur, 'src/novo.ts', st(agora + 3000, 30, agora + 500)) === 'mudou';
r.removido = mudanca(cur, 'src/novo.ts', null) === 'removido' && !cur.vistos.has('src/novo.ts');
r.editadoSemBaseline = mudanca(cur, 'README.md', st(agora + 200, 80, velho)) === 'mudou';
const bad = Object.entries(r).filter(([, v]) => v !== true).map(([k]) => k);
console.log(JSON.stringify({ ok: !bad.length, total: Object.keys(r).length, falhas: bad }));
process.exit(bad.length ? 1 : 0);
