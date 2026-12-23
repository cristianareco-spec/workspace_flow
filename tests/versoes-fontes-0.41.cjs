/**
 * Lê de verdade, pela internet, a fonte oficial de cada agente (0.41), com o mesmo código do app. Um GET por endereço, sem
 * nada da pessoa. Nenhum agente é instalado, aberto nem atualizado. Rode quando mexer em `emDia` (electron/programas.cjs)
 * ou quando um agente parar de avisar. Fora da rotina dos testes: depende da internet.
 *   node tests/versoes-fontes-0.41.cjs            (atrás de um proxy: NODE_USE_ENV_PROXY=1 na frente)
 */
const { LISTA } = require('../electron/programas.cjs');
const { comandoDe, criarVersoes } = require('../electron/versoes.cjs');

(async () => {
  let pedidos = 0; const v = criarVersoes({ espera: 20_000, buscar: (u, i) => { pedidos++; return fetch(u, i); } }), linhas = [], ruins = [];
  for (const p of LISTA) for (const c of p.emDia ?? []) {
    // no npm e no Homebrew tudo é igual nos três sistemas; no instalador oficial, o endereço e o comando podem mudar
    const jeitos = new Map();
    for (const [plat, arch, nome] of [['linux', 'x64', 'Linux'], ['darwin', 'arm64', 'Mac'], ['win32', 'x64', 'Windows'], ...(p.id === 'antigravity' ? [['linux', 'arm64', 'Linux ARM'], ['darwin', 'x64', 'Mac Intel'], ['win32', 'arm64', 'Windows ARM']] : [])]) {
      if (plat === 'win32' && c.canal === 'brew') continue;
      const url = typeof c.fonte === 'function' ? c.fonte({ plat, arch }) : c.fonte, cmd = comandoDe(c, plat), diz = cmd.linha ?? [p.bin, ...cmd.args].join(' '), k = url + diz;
      jeitos.set(k, { url, diz, onde: [...(jeitos.get(k)?.onde ?? []), nome] });
    }
    for (const j of jeitos.values()) { const lida = await v.perguntar({ ...c, url: j.url }); if (!lida) ruins.push(j.url); linhas.push([p.id, c.canal, j.onde.join(', '), lida || 'NÃO LEU', j.url, j.diz]); }
  }
  for (const l of linhas) console.log(l.join(' | '));
  console.log(JSON.stringify({ quando: new Date().toISOString(), pedidos, ruins }, null, 1)); process.exit(ruins.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
