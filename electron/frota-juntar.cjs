/**
 * Frota (0.41): juntar uma versão ao projeto sem tocar em nada que a pessoa não gravou.
 *
 * A junção é montada inteira fora da pasta (merge-tree e commit-tree) e só depois o projeto avança até ela. Assim o
 * Git confere tudo antes de mexer no primeiro arquivo, e recusa passar por cima do que ele ignora: esses arquivos só
 * existem ali, sem cópia em lugar nenhum. Se algo parar no meio do caminho (um arquivo preso, o disco cheio, o Git que
 * morreu), o que já tinha mudado volta a ser o que era. O trama só apaga o que o próprio Git disse que devia sair e não saiu.
 */
const fs = require('./disco.cjs');
const path = require('node:path');
const crypto = require('node:crypto');

/** O primeiro Git que monta uma junção fora da pasta. */
const MINIMO = [2, 38];
/** "2.30.1" quando o Git é antigo demais, '' quando serve (ou quando não deu para saber). */
function gitAntigo(saida) {
  const v = /(\d+)\.(\d+)(?:\.\d+)*/.exec(String(saida ?? ''));
  return v && (Number(v[1]) - MINIMO[0] || Number(v[2]) - MINIMO[1]) < 0 ? v[0] : '';
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
/** Assina o que é só de passagem, quando o Git da pessoa ainda não tem nome. */
const NINGUEM = ['-c', 'user.name=trama', '-c', 'user.email=trama@localhost'];
/**
 * Como as duas versões se encontram, sem mudar nada: { arvore } pronta ou { conflito: [arquivos] }. `base`: compara a partir desta
 * versão. Serve para quando o histórico do projeto foi refeito: pelo caminho comum, o que tiraram de lá voltaria junto.
 */
async function encontro(git, root, cabeca, versao, base = '') {
  let lados = [cabeca, versao];
  if (base) { // as mesmas três pastas, numa história de duas versões (o --merge-base do Git é mais novo que o mínimo daqui)
    const solta = async (v, pai) => (await git(root, [...NINGUEM, 'commit-tree', `${v}^{tree}`, ...(pai ? ['-p', pai] : []), '-m', 'encontro'])).out.trim(), pai = await solta(base);
    lados = [await solta(cabeca, pai), await solta(versao, pai)];
  }
  const r = await git(root, ['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', ...lados], { aceita: [0, 1] });
  const [arvore, ...achados] = r.out.split('\0').filter(Boolean);
  // arquivo de um lado e pasta do outro: o Git põe o nome da versão no fim ("dados~746d8e…")
  return r.cod === 1 ? { conflito: semVersao(achados, lados) } : { arvore };
}
const semVersao = (l, lados) => [...new Set(l.map((f) => { const x = lados.find((v) => f.includes(`~${v}`)); return x ? f.slice(0, f.lastIndexOf(`~${x}`)) : f; }))];

const olhar = (root, f) => { try { return fs.lstatSync(path.join(root, f)); } catch { return null; } };
const marca = (s) => (s ? `${s.mode}|${s.size}|${s.mtimeMs}|${s.ctimeMs}|${s.ino}` : '');
/**
 * O caminho leva para fora do projeto? Pode ser um ".." escrito no repositório, ou uma pasta que a pessoa trocou por um atalho para outro
 * disco. O Git não entra ali, e o trama também não. `vistas` guarda a resposta de cada pasta.
 */
function deFora(root, f, vistas) {
  const p = f.split('/'); if (p.some((x) => !x || x === '.' || x === '..') || path.relative(root, path.join(root, f)).split(path.sep).join('/') !== f) return true;
  for (let i = 1; i < p.length; i++) { const d = p.slice(0, i).join('/'); if (!vistas.has(d)) vistas.set(d, !!olhar(root, d)?.isSymbolicLink()); if (vistas.get(d)) return true; }
  return false;
}

/** Tudo o que a junção muda no projeto, com o que está no disco agora. */
async function mapa(git, root, de, para) {
  const p = (await git(root, ['diff-tree', '-r', '-z', '--no-renames', '--no-commit-id', de, para])).out.split('\0'), l = [], vistas = new Map();
  for (let i = 0; i + 1 < p.length; i += 2) {
    const [, saiu, entra, velho, novo, tipo] = /^:(\d+) (\d+) ([a-f0-9]+) ([a-f0-9]+) (\w)/.exec(p[i]) ?? []; if (!tipo) break;
    const f = p[i + 1], fora = deFora(root, f, vistas), s = fora ? null : olhar(root, f);
    l.push({ f, tipo, velho, novo, fora, sub: saiu === '160000' || entra === '160000', liga: saiu === '120000', havia: !!s && !s.isDirectory(), antes: marca(s) });
  }
  const doGit = new Set(l.map((x) => x.f)); // atalho que é do próprio repositório, e que vira pasta nesta versão, o Git sabe trocar
  l.atalhos = [...vistas].filter(([d, e]) => e && !doGit.has(d)).map(([d]) => { try { return { d, alvo: fs.readlinkSync(path.join(root, d)) }; } catch { return null; } }).filter(Boolean);
  return l;
}
/**
 * No Windows, o Git atravessa um atalho de pasta e apaga o arquivo do outro lado, fora do projeto. Por isso o atalho sai da frente antes
 * dele e volta depois. Sai só o atalho: o que está do outro lado ninguém toca. Se a versão nova muda ou traz algo ali, nada começa.
 */
function tirarAtalhos(root, l, verbo) {
  const preso = l.find((x) => x.tipo !== 'D' && l.atalhos.some((a) => x.f.startsWith(`${a.d}/`)));
  if (preso) { const { d } = l.atalhos.find((a) => preso.f.startsWith(`${a.d}/`)); throw new Error(`Neste projeto, ${d} é um atalho para outra pasta, e a versão nova mexe em ${preso.f}. O projeto continua como estava. Tire o atalho ou traga a pasta de volta, e tente ${verbo} de novo.`); }
  try { for (const { d } of l.atalhos) fs.unlinkSync(path.join(root, d)); } catch (e) { reporAtalhos(root, l.atalhos); throw new Error(`Não consegui proteger um atalho de pasta antes de ${verbo}. O projeto continua como estava. (${e.code ?? e.message})`); }
}
function reporAtalhos(root, atalhos) {
  for (const { d, alvo } of atalhos) { const aqui = path.join(root, d); if (!olhar(root, d)) try { fs.mkdirSync(path.dirname(aqui), { recursive: true }); const la = path.resolve(path.dirname(aqui), alvo); try { fs.symlinkSync(la, aqui, 'junction'); } catch { fs.symlinkSync(la, aqui, 'dir'); } /* pasta de rede só aceita o segundo */ } catch { /* o disco não deixou */ } }
}

/** O número que o Git daria a cada arquivo, como ele está no disco. '' para o que não deu para ler. */
async function numeros(git, root, l) {
  if (!l.length) return [];
  try { const r = (await git(root, ['hash-object', '--stdin-paths'], { entrada: `${l.join('\n')}\n` })).out.trim().split('\n'); if (r.length === l.length) return r; } catch { /* um deles não abre, ou tem quebra de linha no nome */ }
  const r = []; for (const f of l) r.push(await git(root, ['hash-object', '--', f]).then((x) => x.out.trim(), () => '')); return r;
}
/** O número de um atalho: o Git guarda para onde ele aponta. */
function numeroDoAtalho(root, f, como) { try { const b = Buffer.from(fs.readlinkSync(path.join(root, f)).split(path.sep).join('/')); return crypto.createHash(como.length === 64 ? 'sha256' : 'sha1').update(`blob ${b.length}\0`).update(b).digest('hex'); } catch { return ''; } }
/**
 * O que está no disco é o que o Git grava para esta versão do arquivo? Serve onde o número engana: com a troca de quebras de linha do
 * Windows, ele muda sem o arquivo ter mudado. `pedaco`: vale também só o começo (o disco encheu, ou o Git morreu escrevendo).
 */
async function eDaVersao({ pedacos, root }, versao, f, pedaco = false) {
  let fd; try { fd = fs.openSync(path.join(root, f), 'r'); } catch { return false; }
  try {
    const { size } = fs.fstatSync(fd); let em = 0, igual = true, inteiro = true;
    const veio = await pedacos(root, ['cat-file', '--filters', `${versao}:${f}`], (b) => { const c = Buffer.alloc(b.length), n = fs.readSync(fd, c, 0, b.length, em); em += n; igual = c.subarray(0, n).equals(b.subarray(0, n)); inteiro = n === b.length; return igual && inteiro; });
    return veio && igual && em === size && (inteiro || pedaco);
  } catch { return false; } finally { fs.closeSync(fd); }
}

/**
 * Volta só o que a junção mexeu, e devolve o que não deu para voltar. Os arquivos saem de uma cópia do índice de antes: assim nada depende
 * de o Git do projeto estar livre. Com `-u`, a cópia anota o tamanho de cada um como ficou: no Windows a quebra de linha pode mudar, e sem isso
 * o Git diria que o arquivo mudou. O que tem outro conteúdo é da pessoa (ela gravou bem nessa hora), e fica.
 */
async function desfazer(ctx, l, pastas) {
  const { git, root, indice, cabeca, versao } = ctx, pasta = (f) => !!olhar(root, f)?.isDirectory(), arquivo = (f) => !!olhar(root, f)?.isFile();
  const tocados = l.filter((x) => !x.fora && !x.sub && marca(olhar(root, x.f)) !== x.antes), noDisco = tocados.filter((x) => arquivo(x.f)), ids = await numeros(git, root, noDisco.map((x) => x.f)), dela = new Set(), prontos = new Set();
  for (const [i, x] of noDisco.entries()) {
    if (x.tipo !== 'A' && x.velho !== x.novo && (ids[i] === x.velho || await eDaVersao(ctx, cabeca, x.f))) prontos.add(x);
    else if (ids[i] !== x.novo && !(await eDaVersao(ctx, versao, x.f, true))) dela.add(x);
  }
  const volta = tocados.filter((x) => !dela.has(x) && !prontos.has(x));
  for (const x of volta) if (x.tipo === 'A' && !x.havia && olhar(root, x.f) && !pasta(x.f)) try { fs.rmSync(path.join(root, x.f), { force: true }); } catch { /* um programa segura: vai na lista do que sobrou */ }
  // só pastas vazias que a junção criou: rmdir recusa o resto
  for (const p of [...pastas, ...l.filter((x) => x.tipo === 'A' && x.sub && !x.fora && !x.antes).map((x) => x.f)].sort((a, b) => b.length - a.length)) try { fs.rmdirSync(path.join(root, p)); } catch { /* tem coisa dentro, ou nem chegou a existir */ }
  const velhos = [...volta.filter((x) => x.tipo !== 'A'), ...l.filter((x) => x.sub && x.tipo !== 'A' && x.antes && !olhar(root, x.f))].map((x) => x.f), traz = (f) => git(root, ['checkout-index', '-u', '-f', '-q', '-z', '--stdin'], { entrada: `${f.join('\0')}\0`, indice });
  if (velhos.length) await traz(velhos).catch(async () => { for (const f of velhos) await traz([f]).catch(() => {}); }); // um que falha não pode levar os outros
  const conferir = tocados.filter((x) => x.tipo !== 'A' && arquivo(x.f)), agora = await numeros(git, root, conferir.map((x) => x.f)), certos = new Set(); for (const [i, x] of conferir.entries()) if (agora[i] === x.velho || await eDaVersao(ctx, cabeca, x.f)) certos.add(x);
  const ligado = (x) => x.liga && !!olhar(root, x.f)?.isSymbolicLink() && numeroDoAtalho(root, x.f, x.velho) === x.velho;
  return tocados.filter((x) => (x.tipo === 'A' ? !x.havia && !!olhar(root, x.f) && !pasta(x.f) : x.tipo === 'D' ? !olhar(root, x.f) || pasta(x.f) : !certos.has(x) && !ligado(x))).map((x) => x.f);
}
/** O índice do Git volta a ser o de antes, e a trava que o nosso Git deixou ao morrer sai do caminho: com ela ali, nada mais funcionaria. */
async function voltarIndice({ dono, indice, comeco, morreu }) {
  const trava = `${dono}.lock`, ve = () => { try { return fs.statSync(trava); } catch { return null; } };
  const s = morreu ? ve() : null; if (s && s.ctimeMs >= comeco - 50) { await espera(1200); const t = ve(); if (t && marca(t) === marca(s)) try { fs.unlinkSync(trava); } catch { /* está em uso: é de outro programa */ } }
  const era = fs.readFileSync(indice), st = fs.statSync(indice); if (fs.readFileSync(dono).equals(era)) return;
  for (let i = 0; ; i++) try { fs.writeFileSync(trava, era, { flag: 'wx' }); break; } catch (e) { if (i === 10 || e.code !== 'EEXIST') throw e; await espera(300); }
  fs.utimesSync(trava, st.atime, st.mtime); fs.renameSync(trava, dono);
}

const nomes = (f) => `${f.slice(0, 3).join(', ')}${f.length > 3 ? ' e outros' : ''}`;
const lista = (saida, re) => (re.exec(saida)?.[1] ?? '').split('\n').map((x) => x.trim()).filter(Boolean);
/** O Git conferiu e não mexeu em nada: o motivo em palavras simples, ou '' se a falha foi outra. `verbo`: juntar ou atualizar. */
function recusa(s, verbo = 'juntar') {
  const ela = verbo === 'juntar' ? 'a junção' : 'a atualização';
  let f = lista(s, /local changes to the following files would be overwritten by (?:merge|checkout):\n((?:[\t ]+.*\n?)+)/);
  if (f.length) return `O projeto tem mudanças não gravadas em ${nomes(f)}. Grave essas mudanças antes de ${verbo}.`;
  f = lista(s, /untracked working tree files would be overwritten by (?:merge|checkout):\n((?:[\t ]+.*\n?)+)/);
  if (f.length) return `O projeto já tem ${nomes(f)}, fora do histórico, e ${ela} passaria por cima. Mude o nome ou guarde em outro lugar antes de ${verbo}.`;
  f = lista(s, /untracked working tree files would be removed by (?:merge|checkout):\n((?:[\t ]+.*\n?)+)/);
  if (f.length) return `${ela[0].toUpperCase()}${ela.slice(1)} tira ${nomes(f)} do projeto, e o seu está fora do histórico: ele sumiria. Guarde em outro lugar, tente de novo e depois ponha de volta.`;
  f = lista(s, /would lose untracked files in them:\n((?:[\t ]+.*\n?)+)/);
  if (f.length) return `A pasta ${nomes(f)} do projeto tem arquivos fora do histórico, e ${ela} apagaria a pasta. Guarde em outro lugar antes de ${verbo}.`;
  if (/index\.lock': File exists/.test(s)) return 'Outro programa está usando o Git deste projeto. Espere um pouco e tente de novo. Se não passar, feche os programas que usam esta pasta.';
  if (/Not possible to fast-forward/.test(s)) return `O projeto mudou bem na hora de ${verbo}. Tente de novo.`;
  return '';
}
/** O Git parou depois de já ter mexido em algum arquivo: por quê, e o que fazer antes de tentar de novo. */
function parou(err, root) {
  const s = err.saida || '', filtro = /fatal: (.+?): (?:smudge|clean) filter (.+?) failed/.exec(s), sem = /unable to write file '?([^'\n:]+?)'?(?::|\n|$)/.exec(s)?.[1], preso = /unable to (?:unlink old|unlink|create file|create symlink|open|stat just-written file) '?([^'\n:]+?)'?(?::|\n|$)/.exec(s)?.[1];
  let livre = Infinity; try { const d = fs.statfsSync(root); livre = d.bavail * d.bsize; } catch { /* disco que não conta quanto tem */ }
  if (/No space left|Disk quota exceeded/i.test(s) || (sem && livre < 64 << 20)) return ['Faltou espaço no disco.', 'Libere espaço'];
  if (sem) return [`Não deu para gravar ${sem}: falta espaço no disco, ou ele está protegido.`, 'Veja o disco'];
  if (preso) return [`Não deu para mudar ${preso}: ele está aberto em outro programa ou protegido.`, 'Feche o programa'];
  if (filtro) return [`O programa que prepara ${filtro[1]} (${filtro[2]}) não funcionou.`, 'Se ele usa a internet, veja a ligação'];
  return [!s.trim() || err.morreu ? 'O Git fechou no meio do caminho.' : `O Git parou no meio: ${err.message}`, 'Espere um pouco'];
}

/**
 * Junta `versao` ao ramo aberto em `root`. Devolve { commit, presos } ou { conflito }.
 * `presos`: arquivos que deviam sair, mas um programa aberto não deixou apagar.
 * `reto`: se o projeto não tem nada de próprio, ele só anda até `versao`, sem criar uma junção. `troca`: o histórico de lá foi
 * refeito e o projeto não tem nada de próprio (quem chama já provou): ele passa para `versao`, mesmo sem ser continuação.
 * `base`: ver `encontro`. O trabalho entra como uma versão só, sem trazer o histórico velho.
 */
async function avancar({ git, pedacos, root, versao, titulo, autor = [], mensagem = `Juntar: ${titulo}`, reto = false, troca = false, base = '', verbo = 'juntar' }) {
  const cabeca = (await git(root, ['rev-parse', 'HEAD^{commit}'])).out.trim(), ir = (commit) => andar({ git, pedacos, root, cabeca, commit, verbo });
  if (troca) {
    // o projeto anda até uma junção que tem os arquivos de lá: assim o Git confere tudo como numa atualização comum, e para inteiro se algo der errado
    const ponte = (await git(root, [...NINGUEM, 'commit-tree', `${versao}^{tree}`, '-p', cabeca, '-p', versao, '-m', 'Trocar pelo histórico de lá'])).out.trim(), r = await ir(ponte);
    for (let i = 0; ; i++) try { await git(root, ['update-ref', '-m', 'trama: trocar de historico', 'HEAD', versao, ponte]); break; } catch { if (i === 6) throw new Error('Os arquivos já são os de lá, mas outro programa segura o histórico do projeto. Feche os programas que usam esta pasta e olhe de novo.'); await espera(400); }
    return { ...r, commit: versao };
  }
  if (reto && (await git(root, ['merge-base', '--is-ancestor', cabeca, versao], { aceita: [0, 1] })).cod === 0) return ir(versao);
  const e = await encontro(git, root, cabeca, versao, base);
  if (e.conflito) return e;
  const assina = (await git(root, ['config', '--type=bool', 'commit.gpgSign'], { aceita: [0, 1, 128] })).out.trim() === 'true' ? ['-S'] : [];
  return ir((await git(root, [...autor, 'commit-tree', e.arvore, '-p', cabeca, ...(base ? [] : ['-p', versao]), ...assina, '-m', mensagem])).out.trim());
}
/** Leva os arquivos do projeto de `cabeca` até `commit`. Se algo parar no meio, tudo volta a ser o que era. */
async function andar({ git, pedacos, root, cabeca, commit, verbo }) {
  const l = await mapa(git, root, cabeca, commit), pastas = new Set();
  for (const x of l) if (x.tipo === 'A' && !x.fora) for (let p = path.posix.dirname(x.f); p !== '.' && !pastas.has(p) && !olhar(root, p)?.isDirectory(); p = path.posix.dirname(p)) pastas.add(p);
  const dono = path.resolve(root, (await git(root, ['rev-parse', '--git-path', 'index'])).out.trim()), indice = `${dono}.trama-${process.pid}-${Date.now().toString(36)}`;
  let disse = '';
  try {
    try { const s = fs.statSync(dono); fs.copyFileSync(dono, indice); fs.utimesSync(indice, s.atime, s.mtime); } catch (e) { throw new Error(e.code === 'ENOSPC' ? 'Faltou espaço no disco. O projeto continua como estava. Libere espaço e tente de novo.' : `Não deu para guardar uma cópia antes de ${verbo}. O projeto continua como estava. (${e.code ?? e.message})`); }
    tirarAtalhos(root, l, verbo);
    for (let vez = 0; ; vez++) {
      const comeco = Date.now();
      try { disse = (await git(root, ['merge', '--ff-only', '--no-stat', '--no-overwrite-ignore', '--no-autostash', '--no-verify-signatures', commit])).erro; break; } catch (err) {
        if (err.antes) throw err; // electron/git-seguro.cjs: o Git nem abriu
        const s = err.saida || '', motivo = recusa(s, verbo);
        if (vez < 3 && /index\.lock': File exists/.test(s)) { await espera(400); continue; } // o editor da pessoa só estava olhando
        if (motivo) throw new Error(motivo); // o Git parou antes de tocar em qualquer arquivo: não há o que voltar
        if ((await git(root, ['rev-parse', 'HEAD^{commit}'])).out.trim() === commit) { disse = s; break; } // já tinha terminado: só não conseguiu contar
        const ctx = { git, pedacos, root, cabeca, versao: commit, indice, dono, comeco, morreu: !!err.morreu || !/^(?:fatal|error): /m.test(s) }, ficou = await desfazer(ctx, l, pastas).catch(() => ['']); await voltarIndice(ctx).catch(() => { if (!ficou.length) ficou.push(''); });
        const [por, faca] = parou(err, root);
        throw new Error(`${por} ${ficou.length ? (ficou[0] ? `Confira no projeto: ${nomes(ficou)}.` : 'Confira os arquivos do projeto antes de continuar.') : `O projeto continua como estava. ${faca} e tente de novo.`}`);
      }
    }
  } finally { fs.rmSync(indice, { force: true }); reporAtalhos(root, l.atalhos); }
  // o que devia sair e um programa segurou, dito pelo próprio Git. O que ficou por outro motivo é da pessoa, e o trama não mexe
  const presos = [];
  for (const f of new Set([...disse.matchAll(/^warning: unable to unlink '(.+)': /gm)].map((m) => m[1]))) {
    const x = l.find((y) => y.f === f && y.tipo === 'D' && !y.sub && !y.fora), igual = () => !!x?.antes && marca(olhar(root, f)) === x.antes; if (!igual()) continue;
    if ((await numeros(git, root, [f]))[0] === x.velho && igual()) try { fs.rmSync(path.join(root, f)); continue; } catch { /* continua preso */ }
    presos.push(f);
  }
  return { commit, presos };
}

module.exports = { gitAntigo, encontro, avancar, recusa };
