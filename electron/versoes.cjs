// Agentes em dia (0.41): descobre se um agente instalado neste computador tem versão nova de verdade.
//
// - A fonte é a oficial de cada agente e depende de como ele foi instalado (a tabela está em electron/programas.cjs).
//   Sem saber por onde ele veio, não há aviso: avisar o que o botão não resolve seria pior que ficar quieto.
// - Um GET simples por fonte, no máximo uma vez por dia, só pelos agentes que existem aqui. Vai sem cookie, sem conta,
//   sem nome, sem caminho e sem número que identifique alguém.
// - Na dúvida, silêncio. Fonte fora do ar, lenta, grande demais, que muda de endereço ou responde algo que não é uma
//   versão conta como "não sei", nunca como novidade.
// - O que vem da internet é um número para comparar e mostrar. Ele não chega perto de um comando.
const fs = require('node:fs');
const path = require('node:path');
const { POR_ID } = require('./programas.cjs');

/* ---------- o número ---------- */
const VERSAO = /^\d{1,4}(?:\.\d{1,6}){1,3}$/;
/** A versão, se o texto inteiro for uma. Pré-versão ("2.0.0-beta.1"), "v2" e página de erro viram ''. */
const numero = (t) => { const x = typeof t === 'string' && t.length < 200 ? t.trim() : ''; return VERSAO.test(x) ? x : ''; };
/** Número a número: 2.10 é mais nova que 2.9. O que não é versão não é mais novo que nada. */
function maisNova(a, b) {
  const [x, y] = [a, b].map((v) => numero(v).split('.').map(Number)); if (!numero(a) || !numero(b)) return false;
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

/* ---------- por onde o agente veio ---------- */
/** O que é preciso olhar neste computador para saber o canal. Só leitura; nenhum programa é aberto. */
const ambiente = ({ plat = process.platform, arch = process.arch, casa, env = process.env, tem }) => ({
  plat, arch, casa, env, tem,
  real: (f) => { try { return fs.realpathSync(f); } catch { return f; } },
  existe: (f) => fs.existsSync(f),
  escreve: (d) => { try { fs.accessSync(d, fs.constants.W_OK); return true; } catch { return false; } },
  json: (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } },
});
/** O npm guarda o pacote em <prefixo>/lib/node_modules; no Windows, ao lado do atalho. pnpm, bun e mise usam outro lugar. */
function veioDoNpm(pacote, file, real, a) {
  if (a.plat === 'win32') return /\.(?:cmd|bat|ps1)$/i.test(file) && a.existe(path.win32.join(path.win32.dirname(file), 'node_modules', pacote, 'package.json'));
  const i = real.indexOf(`/lib/node_modules/${pacote}/`);
  // pasta do sistema: o comando pediria senha de administrador, que o trama não pede
  return i >= 0 && !/\/installs\/npm-/.test(real) && a.escreve(real.slice(0, i) + '/lib/node_modules');
}
/** O canal deste programa, com o endereço da fonte já pronto. null quando não dá para saber, ou a pessoa não quer saber. */
function canalDe(id, file, amb) {
  const p = POR_ID.get(id); if (!p?.emDia || !file) return null;
  const win = amb.plat === 'win32', a = { ...amb, junta: (win ? path.win32 : path.posix).join }, real = a.real(file);
  const c = p.emDia.find((x) => (x.npm ? veioDoNpm(x.npm, file, real, a) : x.brew ? /\/(?:Caskroom|Cellar)\/([^/]+)\//.exec(real)?.[1] === x.brew : x.onde[win ? 'win' : 'unix'].test(real)) && (!x.so || x.so(a)));
  if (!c || (c.usa && !a.tem(c.usa)) || p.calado?.(a)) return null;
  return { canal: c.canal, url: typeof c.fonte === 'function' ? c.fonte(a) : c.fonte, ler: c.ler, mesma: !!c.mesma, ...(c.args ? { args: c.args } : { linha: c.linha }) };
}
/** O comando fixo de atualizar: { linha } para o sistema rodar, ou { args } para o próprio programa. */
const comandoDe = (c, plat) => (c.args ? { args: c.args } : { linha: typeof c.linha === 'string' ? c.linha : c.linha[plat === 'win32' ? 'win' : 'unix'] });
/** Vale avisar? Mais nova que a daqui e, onde a virada de versão é outra coisa, da mesma linha. */
const novaPara = (c, sabida, daqui) => (maisNova(sabida, daqui) && (!c.mesma || sabida.split('.')[0] === daqui.split('.')[0]) ? sabida : undefined);

/* ---------- a fonte ---------- */
/** Lê o texto da fonte com hora para acabar e tamanho máximo. Só vale resposta 200, no endereço combinado. */
async function lerTexto(url, { buscar, espera, maximo }) {
  const corta = new AbortController(); let timer;
  const prazo = new Promise((_, nao) => { timer = setTimeout(() => { corta.abort(); nao(new Error('A fonte demorou.')); }, espera); });
  const ler = async () => {
    const r = await buscar(url, { method: 'GET', redirect: 'error', cache: 'no-store', credentials: 'omit', headers: { 'User-Agent': 'trama', Accept: '*/*', 'Accept-Language': 'en' }, signal: corta.signal }); // o idioma é fixo: sem isso iria o do computador
    if (r.status !== 200 || !r.body) throw new Error(`A fonte respondeu ${r.status}.`);
    const letras = new TextDecoder(); let texto = '', n = 0;
    for await (const parte of r.body) { n += parte.byteLength; if (n > maximo) throw new Error('Resposta grande demais.'); texto += letras.decode(parte, { stream: true }); }
    return texto + letras.decode();
  };
  try { return await Promise.race([ler(), prazo]); } finally { clearTimeout(timer); corta.abort(); }
}

/**
 * O que as fontes já contaram. `ler`/`gravar`: o texto e o objeto guardados entre uma abertura e outra; `buscar`: o fetch;
 * `ligado`: se o computador está em alguma rede. O arquivo tem só endereço, dia e versão.
 */
function criarVersoes({ ler = () => null, gravar = () => {}, buscar, agora = () => new Date(), ligado = () => true, espera = 8000, maximo = 2 << 20 }) {
  let mem = {}; try { const j = JSON.parse(ler()); if (j && typeof j === 'object' && !Array.isArray(j)) mem = j; } catch { /* primeira vez, ou arquivo estragado */ }
  const pedindo = new Map(), hoje = () => { const d = agora(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-'); };
  /** A última versão que esta fonte contou. '' se ainda não contou nenhuma. */
  const sabida = (c) => numero(mem[c.url]?.versao);
  /** Pergunta à fonte, se ela ainda não foi perguntada hoje. A tentativa que falha também conta: quem insiste é incômodo. */
  function perguntar(c) {
    if (pedindo.has(c.url)) return pedindo.get(c.url);
    if (mem[c.url]?.dia === hoje() || !ligado()) return Promise.resolve(sabida(c));
    const guardar = (v) => { mem = { ...mem, [c.url]: { dia: hoje(), ...(v ? { versao: v } : {}) } }; try { gravar(mem); } catch { /* disco cheio: vale até fechar */ } };
    guardar(sabida(c)); // antes do pedido: fechar o app no meio não abre outra vez no mesmo dia
    // o que a fonte já disse continua verdade se ela falhar hoje
    const p = lerTexto(c.url, { buscar, espera, maximo }).then((t) => { const v = numero(c.ler(t)); if (v) guardar(v); }).catch(() => {}).then(() => { pedindo.delete(c.url); return sabida(c); });
    pedindo.set(c.url, p); return p;
  }
  return { sabida, perguntar, hoje, ligado };
}

/** Nos testes, um servidor neste computador faz o papel das fontes: https://a.com/b vira http://127.0.0.1:1234/a.com/b. */
const desviar = (base, buscar) => (url, init) => { const u = new URL(url); return buscar(`${base}/${u.host}${u.pathname}${u.search}`, init); };

module.exports = { numero, maisNova, ambiente, canalDe, comandoDe, novaPara, criarVersoes, desviar };
