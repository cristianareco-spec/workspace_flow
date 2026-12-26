// A saída do trama (0.45): cada terminal recebe uma ordem de fechar, e não duas, e antes dela o trama solta a ponta do fio por
// onde lê o que o programa escreve. Com terminais de verdade: tests/terminal-saida-0.45.cjs. O app inteiro num Windows antigo de
// mentira: tests/saida-antiga-0.45.cjs. Uso: node tests/saida-0.45.cjs
const erros = []; let n = 0; const igual = (a, b, m) => { n++; const [x, y] = [a, b].map((v) => JSON.stringify(v)); if (x !== y) erros.push(`${m}\n  deu:    ${x}\n  queria: ${y}`); };

/* ---------- no Windows, a segunda ordem usaria um endereço que o sistema já recebeu de volta ---------- */
/** Um terminal como o do node-pty: enquanto o programa não escreve nada, a ordem de fechar fica na fila. */
const falso = (pronto, pid = 0) => {
  const t = { _isReady: pronto, _deferreds: [], ordens: 0, passos: [], fins: [], onExit: (f) => t.fins.push(f), acabou: () => { for (const f of t.fins) f(); }, _agent: { innerPid: pid, outSocket: { destroy: () => { t.passos.push('solta'); } }, kill: () => { t.ordens++; t.passos.push('fecha'); } } };
  t.kill = () => { if (t._isReady) t._agent.kill(); else t._deferreds.push({ run: () => t._agent.kill() }); };
  t.escreveu = () => { t._isReady = true; for (const d of t._deferreds) d.run(); t._deferreds = []; }; return t;
};
const como = (sistema, fn) => { const de = Object.getOwnPropertyDescriptor(process, 'platform'), arq = require.resolve('../electron/caminhos.cjs'); Object.defineProperty(process, 'platform', { ...de, value: sistema }); delete require.cache[arq]; try { return fn(require(arq)); } finally { Object.defineProperty(process, 'platform', de); delete require.cache[arq]; } };
como('win32', ({ fecharTerminal, encerrarTerminais }) => {
  const fecha = (t) => fecharTerminal(t, null), encerra = (...ts) => encerrarTerminais(ts.map((p) => ({ p, started: 0 })), null);
  let t = falso(true); fecha(t); fecha(t); igual(t.ordens, 1, 'dois cliques em Parar');
  t = falso(true); fecha(t); encerra(t); igual(t.ordens, 1, 'Parar, e logo fechar o trama');
  t = falso(true); encerra(t); fecha(t); igual(t.ordens, 1, 'o trama fecha os terminais, e a Frota pede de novo');
  t = falso(false); fecha(t); igual(t.ordens, 0, 'antes da primeira letra a ordem espera na fila'); t.escreveu(); igual(t.ordens, 1, 'e sai quando o programa escreve'); fecha(t); encerra(t); igual(t.ordens, 1, 'uma vez só');
  t = falso(false); fecha(t); encerra(t); igual(t.ordens, 1, 'com a ordem na fila, ao sair o trama fecha na hora'); t.escreveu(); igual(t.ordens, 1, 'e a que estava na fila não sai mais');
  for (const pronto of [true, false]) { t = falso(pronto); encerra(t); igual(t.passos, ['solta', 'fecha'], `ao sair, solta o fio e só então manda fechar (${pronto ? 'já escreveu' : 'ainda não'})`); }
  t = falso(true); fecha(t); igual(t.passos, ['fecha'], 'Parar não solta o fio: a pessoa ainda lê o fim'); encerra(t); igual(t.passos, ['fecha', 'solta'], 'e quem já recebeu a ordem também solta ao sair');
  t = falso(false); encerra(t); igual(t.ordens, 1, 'quem ainda não escreveu nada fecha na hora'); t = { ...falso(true), kill: () => { throw new Error('já fechou'); } }; fecha(t); encerra(t); igual(true, true, 'quem já fechou não derruba a saída');
});
como('linux', ({ fecharTerminal: fecha, encerrarTerminais }) => { const encerra = (...ts) => encerrarTerminais(ts.map((p) => ({ p, started: 0 }))); let t = falso(true); fecha(t); fecha(t); igual(t.ordens, 2, 'fora do Windows, pedir de novo a quem não saiu continua valendo'); t = falso(true); encerra(t); igual(t.passos, ['fecha'], 'e não há ajudante para soltar'); });

/* ---------- antes do Windows 11 24H2 o trama pergunta quem está no terminal, e só depois fecha ---------- */
const dorme = (ms) => new Promise((r) => { setTimeout(r, ms); }), mortos = [], matar = process.kill; process.kill = (x) => { mortos.push(x); };
(async () => {
  const { fecharTerminal, encerrarTerminais } = como('win32', (m) => m), lista = (...ts) => ts.map((p) => ({ p, started: 0 }));
  { const passos = [], um = falso(true, 11), dois = falso(false, 22), tres = falso(false); for (const [x, n] of [[um, 1], [dois, 2], [tres, 3]]) { x._agent.outSocket.destroy = () => passos.push(`solta ${n}`); x._agent.kill = () => passos.push(`fecha ${n}`); }
    let responde; const falta = encerrarTerminais(lista(um, dois, tres), (pids) => { passos.push(`quem está em ${pids}?`); return new Promise((r) => { responde = r; }); }); await dorme(20);
    igual([passos, mortos], [['quem está em 11,22?'], []], 'ao sair, enquanto pergunta ninguém solta o fio: o trama segue lendo'); responde({ 11: [11, 111], 22: [22] }); await falta;
    igual([...new Set(mortos)], [11, 111, 22], 'fecha cada um que estava dentro'); igual(passos.slice(1), ['solta 1', 'solta 2', 'solta 3', 'fecha 1', 'fecha 2', 'fecha 3'], 'e só depois solta todos e manda fechar'); }
  { mortos.length = 0; const t = falso(true, 41); await encerrarTerminais(lista(t), async () => ({})); igual([mortos, t.ordens], [[41], 1], 'o Windows não respondeu: fecha o programa que o trama abriu, e segue'); }
  igual(encerrarTerminais([], () => { throw new Error('sem terminais não há o que perguntar'); }), null, 'sem terminal aberto o trama sai na hora'); igual(encerrarTerminais(lista(falso(true)), null), null, 'num Windows novo também');
  { mortos.length = 0; const t = falso(true, 42); t._agent.exitCode = 0; const vistos = []; await encerrarTerminais([{ p: t, started: Date.now() }], async (pids) => { vistos.push(pids); return {}; }); igual([vistos, mortos, t.ordens], [[[]], [], 1], 'o programa já saiu: o número dele pode ser de outro, e o trama não pergunta por ele nem o encerra'); }
  { mortos.length = 0; encerrarTerminais([{ p: falso(true, 51), started: Date.now() - 500 }, { p: falso(true, 52), started: Date.now() - 60_000 }], null); igual(mortos, [51], 'quem acabou de nascer é encerrado pelo número. Quem já estava ali fecha com o terminal, e pode guardar o que fazia'); }

  mortos.length = 0; const vezes = [], fins = {}, pergunta = async ([pid], o) => { vezes.push(pid); if (o) { fins[pid] = o.aoFim; igual(o.fechar, true, 'em Parar é o ajudante que encerra cada um'); } return { [pid]: [pid, pid * 10] }; }, um = falso(true, 31), mudo = falso(false, 32), nascendo = falso(false, 0), saindo = falso(true, 34);
  for (const x of [um, mudo, nascendo, saindo]) { x._agent._getConsoleProcessList = async () => ['a biblioteca perguntou tarde']; fecharTerminal(x, pergunta); fecharTerminal(x, pergunta); }
  await dorme(20); igual([vezes, um.ordens, mudo.ordens, nascendo.ordens], [[31, 32, 34], 1, 1, 0], 'Parar: dois cliques valem por um, quem nunca escreveu nada também fecha, e quem ainda não nasceu espera');
  igual([await um._agent._getConsoleProcessList(), mortos], [[], []], 'e nem a biblioteca nem o trama encerram ninguém pelo número');
  { fins[31](); fins[34](); igual(encerrarTerminais([], pergunta), null, 'os terminais já fecharam: o trama sai na hora'); igual(mortos, [32, 320], 'mas quem ainda estava saindo do último Parar fecha junto'); fins[32](); mortos.length = 0; encerrarTerminais([], pergunta); igual(mortos, [], 'e quem já saiu não é procurado de novo'); }
  { mortos.length = 0; const t = falso(true, 61); fecharTerminal(t, async () => ({})); await dorme(5); igual([mortos, t.ordens], [[61], 1], 'Parar sem resposta do Windows: sai o programa que o trama abriu, e o terminal fecha'); }
  { mortos.length = 0; const t = falso(true, 62); fecharTerminal(t, async () => ({ 62: [] })); await dorme(5); igual([mortos, t.ordens], [[62], 1], 'ou quando ele ainda está chegando ao terminal'); }
  await encerrarTerminais(lista(saindo), pergunta); igual([saindo.ordens, saindo.passos], [1, ['fecha', 'solta']], 'Parar, e logo fechar o trama: uma ordem só'); nascendo._agent.innerPid = 33; await dorme(150); igual([vezes.at(-1), nascendo.ordens], [33, 1], 'quem nasceu depois do clique também fecha');
  process.kill = matar;

  console.log(JSON.stringify({ erros }, null, 1)); console.log(erros.length ? `saida: ${erros.length} de ${n} falharam` : `saida: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
})();
