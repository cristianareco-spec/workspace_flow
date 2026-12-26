/**
 * Frota (0.41): juntar uma versão ao projeto sem tocar em nada que a pessoa não gravou.
 *
 * A junção é montada inteira fora da pasta (merge-tree e commit-tree) e só depois o projeto avança até ela. Assim o
 * Git confere tudo antes de mexer no primeiro arquivo, e recusa passar por cima do que ele ignora: esses arquivos só
 * existem ali, sem cópia em lugar nenhum. Se um programa segurar um arquivo no meio do caminho, o que já tinha mudado
 * volta a ser o que era.
 */
const fs = require('./disco.cjs');
const path = require('node:path');

/** O primeiro Git que monta uma junção fora da pasta. */
const MINIMO = [2, 38];
/** "2.30.1" quando o Git é antigo demais, '' quando serve (ou quando não deu para saber). */
function gitAntigo(saida) {
  const v = /(\d+)\.(\d+)(?:\.\d+)*/.exec(String(saida ?? ''));
  return v && (Number(v[1]) - MINIMO[0] || Number(v[2]) - MINIMO[1]) < 0 ? v[0] : '';
}

/** Como as duas versões se encontram, sem mudar nada: { arvore } pronta ou { conflito: [arquivos] }. */
async function encontro(git, root, cabeca, versao) {
  const r = await git(root, ['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', cabeca, versao], { aceita: [0, 1] });
  const [arvore, ...nomes] = r.out.split('\0').filter(Boolean);
  return r.cod === 1 ? { conflito: [...new Set(nomes)] } : { arvore };
}

const olhar = (root, f) => { try { return fs.lstatSync(path.join(root, f)); } catch { return null; } };
const marca = (s) => (s ? `${s.mode}|${s.size}|${s.mtimeMs}|${s.ctimeMs}|${s.ino}` : '');

/** Tudo o que a junção muda no projeto, com o que está no disco agora. */
async function mapa(git, root, de, para) {
  const p = (await git(root, ['diff-tree', '-r', '-z', '--no-renames', '--no-commit-id', de, para])).out.split('\0'), l = [];
  for (let i = 0; i + 1 < p.length; i += 2) {
    const [, saiu, entra, , novo, tipo] = /^:(\d+) (\d+) ([a-f0-9]+) ([a-f0-9]+) (\w)/.exec(p[i]) ?? []; if (!tipo) break;
    const s = olhar(root, p[i + 1]);
    l.push({ f: p[i + 1], tipo, novo, sub: saiu === '160000' || entra === '160000', havia: !!s && !s.isDirectory(), antes: marca(s) });
  }
  return l;
}

/** Volta só o que a junção mexeu. Devolve o que não deu para voltar. */
async function desfazer(git, root, de, l, pastas) {
  const tocados = l.filter((x) => marca(olhar(root, x.f)) !== x.antes), pasta = (f) => !!olhar(root, f)?.isDirectory();
  // o que está no disco é o que a junção escreveu? Outro conteúdo é da pessoa (ou chegou pela metade): não se apaga
  const noDisco = tocados.filter((x) => olhar(root, x.f)?.isFile()), id = async (args, o) => (await git(root, ['hash-object', ...args], o)).out.trim().split('\n');
  const ids = !noDisco.length ? [] : await id(['--stdin-paths'], { entrada: noDisco.map((x) => x.f).join('\n') + '\n' }).catch(() => Promise.all(noDisco.map((x) => id(['--', x.f]).then((r) => r[0], () => ''))));
  const nossos = new Set(noDisco.filter((x, i) => ids[i] === x.novo)), alheio = (x) => !!olhar(root, x.f)?.isFile() && !nossos.has(x);
  const volta = tocados.filter((x) => !alheio(x)); // o que devia sair e ainda está lá também fica como está
  for (const x of volta) if (x.tipo === 'A' && !x.havia && olhar(root, x.f) && !pasta(x.f)) fs.rmSync(path.join(root, x.f), { force: true });
  // só pastas vazias que a junção criou: rmdir recusa o resto
  const criadas = [...pastas, ...volta.filter((x) => x.tipo === 'A' && x.sub && !x.antes).map((x) => x.f)].sort((a, b) => b.length - a.length);
  for (const p of criadas) try { fs.rmdirSync(path.join(root, p)); } catch { /* tem coisa dentro, ou nem chegou a existir */ }
  const velhos = volta.filter((x) => x.tipo !== 'A' && (!x.sub || !olhar(root, x.f))).map((x) => x.f);
  if (velhos.length) await git(root, ['--literal-pathspecs', 'checkout', de, '--pathspec-from-file=-', '--pathspec-file-nul'], { entrada: velhos.join('\0') }).catch(() => {});
  return tocados.filter((x) => (x.tipo !== 'D' && alheio(x)) || (x.sub ? false : x.tipo === 'A' ? !x.havia && !!olhar(root, x.f) && !pasta(x.f) : !olhar(root, x.f) || pasta(x.f))).map((x) => x.f);
}

const nomes = (f) => `${f.slice(0, 3).join(', ')}${f.length > 3 ? ' e outros' : ''}`;
const lista = (saida, re) => (re.exec(saida)?.[1] ?? '').split('\n').map((x) => x.trim()).filter(Boolean);
/** O Git conferiu e não mexeu em nada: o motivo em palavras simples, ou '' se a falha foi outra. `verbo`: juntar ou atualizar. */
function recusa(s, verbo = 'juntar') {
  const ela = verbo === 'juntar' ? 'a junção' : 'a atualização';
  let f = lista(s, /local changes to the following files would be overwritten by merge:\n((?:[\t ]+.*\n?)+)/);
  if (f.length) return `O projeto tem mudanças não gravadas em ${nomes(f)}. Grave essas mudanças antes de ${verbo}.`;
  f = lista(s, /untracked working tree files would be (?:overwritten|removed) by merge:\n((?:[\t ]+.*\n?)+)/);
  if (f.length) return `O projeto já tem ${nomes(f)}, fora do histórico, e ${ela} passaria por cima. Mude o nome ou guarde em outro lugar antes de ${verbo}.`;
  f = lista(s, /would lose untracked files in them:\n((?:[\t ]+.*\n?)+)/);
  if (f.length) return `A pasta ${nomes(f)} do projeto tem arquivos fora do histórico, e ${ela} apagaria a pasta. Guarde em outro lugar antes de ${verbo}.`;
  if (/index\.lock': File exists/.test(s)) return 'Outro programa está usando o Git deste projeto. Espere um pouco e tente de novo. Se não passar, feche os programas que usam esta pasta.';
  if (/Not possible to fast-forward/.test(s)) return `O projeto mudou bem na hora de ${verbo}. Tente de novo.`;
  return '';
}

/**
 * Junta `versao` ao ramo aberto em `root`. Devolve { commit, presos } ou { conflito }.
 * `presos`: arquivos que deviam sair, mas um programa aberto não deixou apagar.
 * `reto`: se o projeto não tem nada de próprio, ele só anda até `versao`, sem criar uma junção. `troca`: o histórico de lá foi
 * refeito e o projeto não tem nada de próprio (quem chama já provou): ele passa para `versao`, mesmo sem ser continuação.
 */
async function avancar({ git, root, versao, titulo, autor = [], mensagem = `Juntar: ${titulo}`, reto = false, troca = false, verbo = 'juntar' }) {
  const cabeca = (await git(root, ['rev-parse', 'HEAD^{commit}'])).out.trim();
  if (troca || (reto && (await git(root, ['merge-base', '--is-ancestor', cabeca, versao], { aceita: [0, 1] })).cod === 0)) return andar({ git, root, cabeca, commit: versao, troca, verbo });
  const e = await encontro(git, root, cabeca, versao);
  if (e.conflito) return e;
  const assina = (await git(root, ['config', '--type=bool', 'commit.gpgSign'], { aceita: [0, 1, 128] })).out.trim() === 'true' ? ['-S'] : [];
  const commit = (await git(root, [...autor, 'commit-tree', e.arvore, '-p', cabeca, '-p', versao, ...assina, '-m', mensagem])).out.trim();
  return andar({ git, root, cabeca, commit, verbo });
}
/** Leva os arquivos do projeto de `cabeca` até `commit`. Se um programa segurar um arquivo no meio, tudo volta a ser o que era. */
async function andar({ git, root, cabeca, commit, troca = false, verbo }) {
  const l = await mapa(git, root, cabeca, commit), pastas = new Set();
  for (const x of l) if (x.tipo === 'A') for (let p = path.posix.dirname(x.f); p !== '.' && !pastas.has(p) && !olhar(root, p)?.isDirectory(); p = path.posix.dirname(p)) pastas.add(p);
  // nesta troca o Git passaria por cima do que ele ignora: aqui quem recusa é o trama
  const porCima = troca ? l.filter((x) => x.tipo === 'A' && x.havia).map((x) => x.f) : []; if (porCima.length) throw new Error(recusa(`untracked working tree files would be overwritten by merge:\n${porCima.map((f) => `\t${f}\n`).join('')}`, verbo));
  for (let vez = 0; ; vez++) {
    try { await git(root, troca ? ['reset', '--keep', commit] : ['merge', '--ff-only', '--no-overwrite-ignore', '--no-autostash', '--no-verify-signatures', commit]); break; } catch (err) {
      const s = err.saida || '', motivo = recusa(s, verbo);
      if (vez < 3 && /index\.lock': File exists/.test(s)) { await new Promise((r) => setTimeout(r, 400)); continue; } // o editor da pessoa só estava olhando
      if (motivo) throw new Error(motivo); // o Git parou antes de tocar em qualquer arquivo: não há o que voltar
      const ficou = await desfazer(git, root, cabeca, l, pastas).catch(() => ['']);
      const preso = /unable to (?:unlink old|unlink|create file|create symlink|write file|open|stat just-written file) '?([^'\n:]+?)'?(?::|\n|$)/.exec(s)?.[1], cheio = /No space left/i.test(s);
      const por = cheio ? 'Faltou espaço no disco.' : preso ? `Não deu para mudar ${preso}: ele está aberto em outro programa ou protegido.` : `O Git parou no meio: ${err.message}`;
      throw new Error(`${por} ${ficou.length ? (ficou[0] ? `Confira no projeto: ${nomes(ficou)}.` : 'Confira os arquivos do projeto antes de continuar.') : `O projeto continua como estava. ${cheio ? 'Libere espaço' : preso ? 'Feche o programa' : 'Espere um pouco'} e tente de novo.`}`);
    }
  }
  // o que devia sair e um programa segurou: o conteúdo está no histórico, e a pessoa fica sabendo
  const presos = l.filter((x) => { if (x.tipo !== 'D' || x.sub || marca(olhar(root, x.f)) !== x.antes || !x.antes) return false; try { fs.rmSync(path.join(root, x.f)); return false; } catch { return true; } }).map((x) => x.f);
  return { commit, presos };
}

module.exports = { gitAntigo, encontro, avancar, recusa };
