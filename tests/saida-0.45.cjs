// A saída do trama (0.45): cada terminal recebe uma ordem de fechar, e não duas, e antes dela o trama solta a ponta do fio por
// onde lê o que o programa escreve. Com terminais de verdade: tests/terminal-saida-0.45.cjs. Uso: node tests/saida-0.45.cjs
const erros = []; let n = 0; const igual = (a, b, m) => { n++; const [x, y] = [a, b].map((v) => JSON.stringify(v)); if (x !== y) erros.push(`${m}\n  deu:    ${x}\n  queria: ${y}`); };

/* ---------- no Windows, a segunda ordem usaria um endereço que o sistema já recebeu de volta ---------- */
/** Um terminal como o do node-pty: enquanto o programa não escreve nada, a ordem de fechar fica na fila. */
const falso = (pronto, pid = 0) => {
  const t = { _isReady: pronto, _deferreds: [], ordens: 0, passos: [], fins: [], onExit: (f) => t.fins.push(f), acabou: () => { for (const f of t.fins) f(); }, _agent: { innerPid: pid, outSocket: { destroy: () => { t.passos.push('solta'); } }, kill: () => { t.ordens++; t.passos.push('fecha'); } } };
  t.kill = () => { if (t._isReady) t._agent.kill(); else t._deferreds.push({ run: () => t._agent.kill() }); };
  t.escreveu = () => { t._isReady = true; for (const d of t._deferreds) d.run(); t._deferreds = []; }; return t;
};
const como = (sistema, fn) => { const de = Object.getOwnPropertyDescriptor(process, 'platform'), arq = require.resolve('../electron/caminhos.cjs'); Object.defineProperty(process, 'platform', { ...de, value: sistema }); delete require.cache[arq]; try { return fn(require(arq)); } finally { Object.defineProperty(process, 'platform', de); delete require.cache[arq]; } };
como('win32', ({ fecharTerminal: fecha, encerrarTerminais }) => {
  const encerra = (...ts) => encerrarTerminais(ts);
  let t = falso(true); fecha(t); fecha(t); igual(t.ordens, 1, 'dois cliques em Parar');
  t = falso(true); fecha(t); encerra(t); igual(t.ordens, 1, 'Parar, e logo fechar o trama');
  t = falso(true); encerra(t); fecha(t); igual(t.ordens, 1, 'o trama fecha os terminais, e a Frota pede de novo');
  t = falso(false); fecha(t); igual(t.ordens, 0, 'antes da primeira letra a ordem espera na fila'); t.escreveu(); igual(t.ordens, 1, 'e sai quando o programa escreve'); fecha(t); encerra(t); igual(t.ordens, 1, 'uma vez só');
  t = falso(false); fecha(t); encerra(t); igual(t.ordens, 1, 'com a ordem na fila, ao sair o trama fecha na hora'); t.escreveu(); igual(t.ordens, 1, 'e a que estava na fila não sai mais');
  for (const pronto of [true, false]) { t = falso(pronto); encerra(t); igual(t.passos, ['solta', 'fecha'], `ao sair, solta o fio e só então manda fechar (${pronto ? 'já escreveu' : 'ainda não'})`); }
  t = falso(true); fecha(t); igual(t.passos, ['fecha'], 'Parar não solta o fio: a pessoa ainda lê o fim'); encerra(t); igual(t.passos, ['fecha', 'solta'], 'e quem já recebeu a ordem também solta ao sair');
  t = falso(false); encerra(t); igual(t.ordens, 1, 'quem ainda não escreveu nada fecha na hora'); t = { ...falso(true), kill: () => { throw new Error('já fechou'); } }; fecha(t); encerra(t); igual(true, true, 'quem já fechou não derruba a saída');
});
como('linux', ({ fecharTerminal: fecha, encerrarTerminais }) => { const encerra = (...ts) => encerrarTerminais(ts); let t = falso(true); fecha(t); fecha(t); igual(t.ordens, 2, 'fora do Windows, pedir de novo a quem não saiu continua valendo'); t = falso(true); encerra(t); igual(t.passos, ['fecha'], 'e não há ajudante para soltar'); });

/* ---------- antes do Windows 11 24H2 os programas saem primeiro, com o trama ainda lendo ---------- */
const dorme = (ms) => new Promise((r) => { setTimeout(r, ms); });
(async () => {
  const { fecharTerminal: fecha, encerrarTerminais } = como('win32', (m) => m);
  { const passos = [], um = falso(true, 11), dois = falso(false, 22), tres = falso(false); for (const [x, n] of [[um, 1], [dois, 2], [tres, 3]]) { x._agent.outSocket.destroy = () => passos.push(`solta ${n}`); x._agent.kill = () => passos.push(`fecha ${n}`); }
    let solta; const falta = encerrarTerminais([um, dois, tres], (l) => { passos.push(`programas ${l.map((x) => x._agent.innerPid)}`); return new Promise((r) => { solta = r; }); }); await dorme(20);
    igual(passos, ['programas 11,22,0'], 'enquanto os programas saem, ninguém solta o fio: o trama segue lendo'); solta(); await falta; igual(passos.slice(1), ['solta 1', 'solta 2', 'solta 3', 'fecha 1', 'fecha 2', 'fecha 3'], 'e só depois solta todos e manda fechar'); }
  igual(encerrarTerminais([], () => { throw new Error('sem terminais não há o que esperar'); }), null, 'sem terminal aberto o trama sai na hora'); igual(encerrarTerminais([falso(true)]), null, 'num Windows novo também');
  const vezes = [], antes = async (l) => { vezes.push(...l.map((x) => x._agent.innerPid)); };
  const so = falso(true, 31), preso = falso(true, 32), nascendo = falso(false, 0), sair = falso(true, 34); for (const x of [so, preso, nascendo, sair]) { fecha(x, antes); fecha(x, antes); }
  await dorme(100); igual([vezes, so.ordens, preso.ordens], [[31, 32, 34], 0, 0], 'Parar: dois cliques chamam o ajudante uma vez, e quem ainda não nasceu espera'); so.acabou(); nascendo._agent.innerPid = 33;
  await encerrarTerminais([sair], antes); igual([vezes, sair.ordens, sair.passos], [[31, 32, 34, 34], 1, ['solta', 'fecha']], 'Parar, e logo fechar o trama: a ordem sai na hora');
  await dorme(1700); igual([vezes.at(-1), so.ordens, preso.ordens, sair.ordens], [33, 0, 1, 1], 'quem fechou sozinho não recebe ordem, quem não fechou recebe uma, e quem nasceu depois também é atendido');

  console.log(JSON.stringify({ erros }, null, 1)); console.log(erros.length ? `saida: ${erros.length} de ${n} falharam` : `saida: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
})();
