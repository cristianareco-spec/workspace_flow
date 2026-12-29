/**
 * Um arquivo deste computador aberto no navegador do trama (0.47.1).
 *
 * Um .html baixado é código de outra pessoa. No navegador comum ele não lê o resto do disco; no Electron, uma página de arquivo lê. Aqui
 * cada arquivo abre numa sessão só dele, vazia e sem internet: ele se mostra, usa imagem, estilo, código, letra e vídeo da própria pasta,
 * e mais nada. Não lê outro arquivo, não põe outro num quadro e não tem por onde mandar o que leu. Link para a internet abre numa aba
 * comum, e só com o clique da pessoa.
 *
 * Um relatório pode precisar da internet para mostrar o gráfico. Se a pessoa permitir, ele abre de novo, do zero, numa sessão com internet
 * e sem a pasta: nem imagem, nem código, nem letra ao lado dele, porque o trama não tem como mostrar um arquivo a esta página sem que ela
 * possa ler e mandar. Do zero porque a página de antes viu a pasta, e guardaria para a de depois. O que ela ainda pode mandar é o que está
 * escrito nela e o que a pessoa digitar nela, e a pergunta diz isso.
 */
const fs = require('./disco.cjs'), path = require('node:path'), { fileURLToPath, pathToFileURL } = require('node:url');
const { session } = require('electron');
const permissoes = require('./permissoes.cjs'), baixados = require('./baixados.cjs');
const { levaParaDentro, web } = require('./endereco.cjs'), { prende, saida } = require('./porta-saida.cjs');
const { assina } = require('./escuta.cjs');

const PODE = {
  image: /\.(?:png|jpe?g|gif|webp|avif|bmp|ico|svg)$/i, stylesheet: /\.css$/i, script: /\.m?js$/i, font: /\.(?:woff2?|ttf|otf|eot)$/i, media: /\.(?:mp4|webm|ogg|ogv|mp3|wav|m4a|flac|mov)$/i,
};
/** Um endereço comprido leva dados junto. Link de gente é curto. */
const LINK = 300;
const ehArquivo = (u) => /^file:/i.test(String(u ?? ''));
const caminho = (u) => { try { const x = new URL(u); return x.protocol !== 'file:' || /%2f|%5c|%00/i.test(x.pathname) ? '' : fileURLToPath(x); } catch { return ''; } };
/** O lugar de verdade: um atalho dentro da pasta pode apontar para fora dela. */
const deVerdade = (p) => { try { return fs.realpathSync.native(p); } catch { return ''; } };
const igual = (p) => (process.platform === 'win32' ? p.toLowerCase() : p);
const naPasta = (arq, dir) => { const r = path.relative(igual(dir), igual(arq)); return !!r && !r.startsWith('..') && !path.isAbsolute(r); };

/** No Windows o mesmo arquivo atende por dois nomes, o longo e o curto (RUNNER~1), e sem ligar para maiúscula. A comparação é sempre pelo lugar de verdade. */
const lugares = (p) => [p, deVerdade(p)].filter(Boolean).map(igual);

/** Com internet, só https de site público (electron/porta-saida.cjs). */
const soHttps = (u) => (u.protocol === 'https:' ? 'publico' : '');
let seq = 0;
/**
 * `getMain`: a janela do trama. `barrou()`: o arquivo quis usar a internet, e a barra conta. `internet`: a pessoa permitiu, só para o
 * arquivo que abre primeiro. `pronta`: a página só carrega depois dela, quando a saída já está fechada.
 * Devolve `{ partition, abre(url), segue(url, tocou) }`: o que a pessoa abriu, e para onde um link dele pode ir.
 */
function cria({ getMain, barrou, internet = false }) {
  const partition = `trama-arquivo-${++seq}`, ses = session.fromPartition(partition), aprovados = new Set(); let dirReal = '';
  const aprovado = (p) => !!p && lugares(p).some((x) => aprovados.has(x));
  permissoes.ligarBasica(ses); baixados.ligar(ses, { getMain }); ses.setSpellCheckerLanguages([]); // o corretor baixaria um dicionário a cada arquivo aberto
  // O que não passa pela escuta (WebRTC, a busca do nome de um site) bate num servidor de saída que não existe.
  const pronta = prende(ses, internet ? soHttps : null);
  const deixa = async (d) => {
    if (d.resourceType === 'mainFrame') return ehArquivo(d.url) && aprovado(caminho(d.url)); // `blob:` e `data:` também não: quem abre página nova é a pessoa
    if (/^(data|blob):/i.test(d.url)) return true;
    if (/^(chrome-extension|devtools|chrome):/i.test(d.url)) return true; // o leitor de PDF e as ferramentas do próprio Chromium
    if (internet) return /^https:/i.test(d.url) && web(d.url) && await levaParaDentro(saida(), d.url) === false;
    if (!ehArquivo(d.url)) { if (/^(https?|wss?):/i.test(d.url)) barrou?.(); return false; }
    const p = caminho(d.url); if (!p || !PODE[d.resourceType]?.test(p) ) return false;
    const real = deVerdade(p); return !!real && naPasta(real, dirReal) && PODE[d.resourceType].test(real);
  };
  assina(ses, 'onBeforeRequest', async (d) => ({ cancel: !await deixa(d) }));
  const abre = (url) => { const p = caminho(url); if (!p || (internet && aprovados.size && !aprovado(p))) return false; for (const x of lugares(p)) aprovados.add(x); if (!dirReal) { const dir = path.dirname(p); dirReal = deVerdade(dir) || dir; } return true; };
  return {
    partition, abre, internet, pronta,
    /** O arquivo quer ir para outro lugar. 'aqui': outra página da mesma pasta. 'aba': um site, ou a página da pasta quando este arquivo tem internet: ela não ganha a dele. '': não vai. */
    segue: (url, tocou) => {
      if (!tocou) return '';
      if (ehArquivo(url)) { const p = caminho(url), real = p && /\.(?:html?|xhtml|pdf|txt)$/i.test(p) ? deVerdade(p) : ''; if (!real || !naPasta(real, dirReal)) return ''; return internet ? 'aba' : abre(url) ? 'aqui' : ''; }
      try { const u = new URL(url); return web(u.href) && !u.username && !u.password && (u.pathname + u.search + u.hash).length <= LINK ? 'aba' : ''; } catch { return ''; }
    },
  };
}
/** Só o arquivo: o que vem depois de `?` e `#` levaria para a página nova o que a de antes leu. */
const enderecoDe = (p) => pathToFileURL(p).href, limpo = (url) => { const p = caminho(url); return p && enderecoDe(p); };
module.exports = { cria, ehArquivo, caminho, enderecoDe, limpo };
