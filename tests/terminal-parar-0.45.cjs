// Parar um terminal com o programa escrevendo sem parar (0.45). No Windows, a ordem de fechar pode esperar o que o programa
// ainda tem a dizer, e quem lê é o próprio trama: se um esperasse o outro, o app inteiro congelava. Aqui outro processo faz o
// papel do trama, com três terminais cheios, e conta quanto tempo ficou parado. Dois cliques em Parar valem por um, e o que o
// programa abriu sai junto com ele.
//   node tests/terminal-parar-0.45.cjs [vezes] [caso]
const { fecharTerminal } = require('../electron/caminhos.cjs'), { encher, olhar, diz, dorme } = require('./apoio/terminais-cheios.cjs');
const CASOS = { falando: ['programas escrevendo sem parar', 'fala', 200_000], crus: ['programas lendo o teclado', 'cru', 'pronto'], mudos: ['programas que nunca escrevem nada', 'mudo', 0], abrindo: ['terminais que acabaram de abrir', 'cru', 0], filhos: ['o programa abriu outro, que escreve sem parar', 'filho', 200_000], aparte: ['o programa abriu outro em outra janela', 'aparte', 200_000], acabando: ['programas que terminam sozinhos na mesma hora', 'acaba', 2000], demorando: ['programas que pedem um tempo para sair', 'demora', 'pronto'] };
if (process.platform === 'win32') CASOS.teimando = ['programas que não atendem à ordem de fechar', 'teimoso', 'pronto']; // no Mac e no Linux quem não atende continua aberto, e a pessoa vê
async function trama(caso) {
  const { ts, viu, pids, ficam } = await encher(CASOS[caso][1], 3, CASOS[caso][2]); let maior = 0, antes = Date.now(); const pulso = setInterval(() => { maior = Math.max(maior, Date.now() - antes); antes = Date.now(); }, 10);
  const logo = caso === 'acabando' || caso === 'abrindo'; if (!logo) { await dorme(caso === 'mudos' ? 1000 : 100); maior = 0; }
  for (const t of ts) { fecharTerminal(t.p); fecharTerminal(t.p); if (!logo) await dorme(60); }
  const fim = Date.now() + 9000; while (Date.now() < fim && ts.some((t) => !t.fim)) await dorme(20); clearInterval(pulso); await dorme(300); // o trama segue aberto depois do Parar
  diz({ viu, pids: [...new Set([...pids, ...ts.map((t) => t.p._agent?.innerPid ?? t.p.pid)])].filter((x) => x > 0), ficam, maior, fecharam: ts.filter((t) => t.fim).length }); process.exit(0);
}
(async () => {
  if (process.argv[2] === 'trama') return trama(process.argv[3]);
  const erros = [], vezes = Number(process.argv[2]) || 2, so = process.argv[3];
  for (const caso of Object.keys(CASOS).filter((c) => !so || c === so)) for (let n = 1; n <= vezes; n++) {
    const [nome] = CASOS[caso], { r, ...x } = await olhar(__filename, caso, 9000);
    if (r) { if (!r.viu) x.erros.push('os programas não chegaram a escrever'); if (r.maior > 1500) x.erros.push(`o trama ficou ${r.maior} ms parado`); if (r.fecharam !== 3) x.erros.push(`só ${r.fecharam} de 3 terminais fecharam`); if (caso === 'aparte' && r.ficam.length !== 3) x.erros.push('os programas à parte não abriram'); }
    console.log(`${nome}, vez ${n}: ${x.preso ? 'PRESO' : r ? `parado por até ${r.maior} ms, ${r.fecharam} de 3 fecharam` : `saiu com ${x.codigo}`}${x.ficou ? `, ${x.ficou} programas sobraram` : ''}`); erros.push(...x.erros.map((e) => `${nome}, vez ${n}: ${e}`));
  }
  console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
})();
