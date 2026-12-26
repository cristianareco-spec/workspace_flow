// Fechar o trama com terminais abertos (0.45). No Windows, o que cada programa escreve chega por um ajudante que corre dentro
// do trama, e ele só termina depois que o trama lê tudo. Fechando, ninguém lê mais: um esperava o outro, e o trama ficava preso
// em segundo plano, sem janela e sem deixar abrir outro. Aqui outro processo faz o papel do trama: manda fechar, para de ler na
// mesma hora, como na saída de verdade, e tem de terminar sozinho. E nenhum programa pode continuar rodando sem ninguém ver.
//   node tests/terminal-saida-0.45.cjs [vezes] [caso]
const { encerrarTerminais, fecharTerminal } = require('../electron/caminhos.cjs'), { encher, olhar, diz, dorme } = require('./apoio/terminais-cheios.cjs');
const CASOS = {
  falando: ['programas escrevendo sem parar', 'fala', 100_000], quietos: ['programas esperando a pessoa', 'quieto', 'pronto'], crus: ['programas lendo o teclado', 'cru', 'pronto'], nascendo: ['programas que acabaram de nascer', 'quieto', 1], acabando: ['programas que terminam sozinhos na mesma hora', 'acaba', 2000],
  parados: ['Parar, e logo fechar o trama', 'fala', 100_000], depois: ['Parar, esperar o terminal fechar, e fechar o trama', 'filho', 100_000], abrindo: ['terminais que acabaram de abrir', 'fala', 0], filhos: ['o programa abriu outro, que escreve sem parar', 'filho', 100_000], aparte: ['o programa abriu outro em outra janela', 'aparte', 100_000],
  // com menos de 3 segundos de vida, o programa também é encerrado pelo número; estes já passaram disso
  velhos: ['Parar um terminal aberto há mais tempo, e logo fechar o trama', 'fala', 100_000], velhosFilhos: ['o mesmo, e o programa tinha aberto outro', 'filho', 100_000], demorando: ['programas que pedem um tempo para sair', 'demora', 'pronto'],
};
if (process.platform === 'win32') CASOS.teimando = ['programas que não atendem à ordem de fechar', 'teimoso', 'pronto'];
const PARA = new Set(['parados', 'depois', 'velhos', 'velhosFilhos']);
async function trama(caso) {
  const { ts, viu, pids, ficam } = await encher(CASOS[caso][1], 4, CASOS[caso][2]); if (caso.startsWith('velhos')) await dorme(3100); const t0 = Date.now();
  if (PARA.has(caso)) for (const t of ts) fecharTerminal(t.p); if (caso === 'depois') while (ts.some((t) => !t.fim)) await dorme(1);
  await encerrarTerminais(ts.filter((t) => !t.fim)); // o app também só passa quem está aberto (electron/terminal.cjs)
  diz({ viu, pids, ficam, ordem: Date.now() - t0 });
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1200); process.exit(0); // daqui em diante o trama não lê mais nada
}
(async () => {
  if (process.argv[2] === 'trama') return trama(process.argv[3]);
  const erros = [], vezes = Number(process.argv[2]) || 2, so = process.argv[3];
  for (const caso of Object.keys(CASOS).filter((c) => !so || c === so)) for (let n = 1; n <= vezes; n++) {
    const [nome] = CASOS[caso], x = await olhar(__filename, caso, 9000); if (x.r && !x.r.viu) x.erros.push('os programas não chegaram a escrever'); if (caso === 'aparte' && x.r?.ficam.length !== 4) x.erros.push('os programas à parte não abriram');
    console.log(`${nome}, vez ${n}: ${x.preso ? 'PRESO' : `saiu em ${x.ms} ms`}, a ordem levou ${x.r?.ordem ?? '?'} ms`); erros.push(...x.erros.map((e) => `${nome}, vez ${n}: ${e}`));
  }
  console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
})();
