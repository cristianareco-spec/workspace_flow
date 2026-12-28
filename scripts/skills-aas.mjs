#!/usr/bin/env node
// Skills do Agentic Awesome Skills (AAS) usadas pelas sessões do Claude Code neste repositório.
// Fonte: https://github.com/sickn33/agentic-awesome-skills (catálogo em https://aaskills.tech/).
//
// Só entram skills lidas e auditadas, numa versão travada (tag + commit). Nada se atualiza sozinho:
// skill é instrução que o agente segue, então cada versão nova passa por leitura antes de entrar.
//
//   node scripts/skills-aas.mjs conferir [--relatorio arquivo.md]
//     Procura uma versão nova do AAS e mostra, skill por skill, o que mudou desde a versão travada.
//     Não muda nada no repositório. Sai com código 0; a primeira linha diz "atualizado" ou "novidade".
//
//   node scripts/skills-aas.mjs instalar [--tag vX.Y.Z] [id ...]
//     Copia as skills da lista (ou só as ids dadas) da tag escolhida para .claude/skills/<pasta>,
//     tira os arquivos marcados em "tirar", escreve ORIGEM.txt e grava a trava em .claude/skills/AAS.json.
//     Use só depois de ler o que o "conferir" mostrou.
//
//   node scripts/skills-aas.mjs verificar
//     Confere se o que está em .claude/skills bate com a trava (ninguém mexeu sem passar pela lista).
//
// O clone do AAS fica fora do repositório, em ~/.cache/trama-skills/aas (raso, só a tag pedida).
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKILLS = path.join(raiz, '.claude', 'skills');
const TRAVA = path.join(SKILLS, 'AAS.json');
const REPO = 'https://github.com/sickn33/agentic-awesome-skills';
const CACHE = process.env.TRAMA_SKILLS_CACHE || path.join(os.homedir(), '.cache', 'trama-skills', 'aas');

const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_LFS_SKIP_SMUDGE: '1', GIT_TERMINAL_PROMPT: '0' } }).trim();

export function lerTrava(arquivo = TRAVA) {
  return JSON.parse(fs.readFileSync(arquivo, 'utf8'));
}

// "v23.10.0" > "v23.9.1": compara número por número.
export function maiorTag(tags) {
  const num = t => t.replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
  const ok = tags.filter(t => /^v\d+(\.\d+){1,3}$/.test(t));
  return ok.sort((a, b) => {
    const x = num(a), y = num(b);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
    return 0;
  }).at(-1) || null;
}

// Digital de uma pasta: sha256 de "caminho\0sha256(conteúdo)\n" de cada arquivo, em ordem.
// Fim de linha CRLF vira LF antes, para o mesmo conteúdo dar a mesma digital no Windows.
export function digitalDaPasta(pasta, ignorar = ['ORIGEM.txt']) {
  const linhas = [];
  const andar = (dir, rel) => {
    for (const nome of fs.readdirSync(dir).sort()) {
      const cheio = path.join(dir, nome), r = rel ? `${rel}/${nome}` : nome;
      const st = fs.lstatSync(cheio);
      if (st.isSymbolicLink()) throw new Error(`atalho não é aceito numa skill: ${r}`);
      if (st.isDirectory()) andar(cheio, r);
      else if (!ignorar.includes(r)) {
        const buf = fs.readFileSync(cheio);
        const txt = buf.includes(0) ? buf : Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
        linhas.push(`${r}\0${crypto.createHash('sha256').update(txt).digest('hex')}\n`);
      }
    }
  };
  andar(pasta, '');
  return crypto.createHash('sha256').update(linhas.join('')).digest('hex');
}

function preparar(tag) {
  if (!fs.existsSync(path.join(CACHE, '.git'))) {
    fs.mkdirSync(CACHE, { recursive: true });
    git(['init', '-q'], CACHE);
    git(['remote', 'add', 'origin', REPO], CACHE);
  }
  git(['fetch', '-q', '--depth', '1', 'origin', 'tag', tag], CACHE);
  return git(['rev-parse', `${tag}^{commit}`], CACHE);
}

function tagsRemotas() {
  return git(['ls-remote', '--tags', '--refs', REPO]).split('\n').map(l => l.split('refs/tags/')[1]).filter(Boolean);
}

// Lista os arquivos de uma skill numa tag, com o conteúdo, sem tirar nada do cache.
function arquivosNaTag(tag, caminho) {
  let lista;
  try { lista = git(['ls-tree', '-r', '--name-only', `${tag}:${caminho}`], CACHE).split('\n').filter(Boolean); } catch { return null; }
  return lista.map(rel => ({ rel, conteudo: execFileSync('git', ['show', `${tag}:${caminho}/${rel}`], { cwd: CACHE, maxBuffer: 64 << 20 }) }));
}

export function relatorioDeMudancas(trava, novaTag, comparar) {
  const linhas = [`# Skills do AAS: ${trava.tag} → ${novaTag}`, ''];
  let mudou = 0;
  for (const s of trava.skills) {
    const r = comparar(s);
    if (r.estado === 'igual') continue;
    mudou++;
    linhas.push(`## ${s.id} (${r.estado})`, '');
    if (r.diff) linhas.push('```diff', r.diff.slice(0, 20000), '```', '');
  }
  if (!mudou) linhas.push('Nenhuma das skills instaladas mudou. Dá para subir a trava sem reler nada.');
  else linhas.push(`${mudou} skill(s) mudaram. Leia cada diferença antes de rodar "instalar --tag ${novaTag}".`, 'Procure instrução que mande pular a pessoa, baixar e rodar programa, mandar dado para fora ou mudar configuração global.');
  return { texto: linhas.join('\n'), mudou };
}

function conferir(args) {
  const trava = lerTrava();
  const nova = maiorTag(tagsRemotas());
  if (!nova || nova === trava.tag) {
    console.log(`atualizado: ${trava.tag} é a versão mais nova do AAS.`);
    return;
  }
  preparar(trava.tag);
  preparar(nova);
  const { texto, mudou } = relatorioDeMudancas(trava, nova, s => {
    let antes, depois;
    try { antes = git(['rev-parse', `${trava.tag}:${s.caminho}`], CACHE); } catch { antes = null; }
    try { depois = git(['rev-parse', `${nova}:${s.caminho}`], CACHE); } catch { depois = null; }
    if (!depois) return { estado: 'saiu do catálogo' };
    if (antes === depois) return { estado: 'igual' };
    const diff = git(['diff', '--stat', '--patch', `${trava.tag}:${s.caminho}`, `${nova}:${s.caminho}`], CACHE);
    return { estado: 'mudou', diff };
  });
  console.log(`novidade: AAS ${nova} (instalado ${trava.tag}); ${mudou} skill(s) da lista mudaram.`);
  console.log('');
  console.log(texto);
  const i = args.indexOf('--relatorio');
  if (i >= 0 && args[i + 1]) fs.writeFileSync(args[i + 1], `novidade: AAS ${nova}\n\n${texto}\n`);
}

function origemTxt(s, trava) {
  const tirados = s.tirar?.length ? `\nArquivos tirados de propósito: ${s.tirar.join(', ')}.` : '';
  return [
    `Skill de terceiros (${s.licenca}), copiada do Agentic Awesome Skills (${REPO}),`,
    `versão ${trava.tag} (commit ${trava.commit.slice(0, 12)}), caminho ${s.caminho}.`,
    `Origem e autoria: ${s.origem}.`,
    `Lida e auditada antes de entrar (segurança e licença). Não entra no instalador do trama.${tirados}`,
    'Para atualizar: node scripts/skills-aas.mjs conferir, ler a diferença e só então instalar.',
    '',
  ].join('\n');
}

function instalar(args) {
  const trava = lerTrava();
  const t = args.indexOf('--tag');
  const tag = t >= 0 ? args[t + 1] : trava.tag;
  const ids = args.filter((a, i) => !a.startsWith('--') && !(t >= 0 && i === t + 1));
  const commit = preparar(tag);
  const nova = { ...trava, tag, commit };
  for (const s of nova.skills) {
    if (ids.length && !ids.includes(s.id)) continue;
    const arquivos = arquivosNaTag(tag, s.caminho);
    if (!arquivos) throw new Error(`${s.id}: ${s.caminho} não existe em ${tag}`);
    const destino = path.join(SKILLS, s.pasta);
    fs.rmSync(destino, { recursive: true, force: true });
    for (const a of arquivos) {
      if (s.tirar?.some(x => a.rel === x || a.rel.startsWith(`${x}/`))) continue;
      const alvo = path.join(destino, a.rel);
      if (!alvo.startsWith(destino + path.sep)) throw new Error(`${s.id}: caminho fora da pasta: ${a.rel}`);
      fs.mkdirSync(path.dirname(alvo), { recursive: true });
      fs.writeFileSync(alvo, a.conteudo);
    }
    for (const [nome, texto] of Object.entries(s.extras || {})) fs.writeFileSync(path.join(destino, nome), texto);
    s.digital = digitalDaPasta(destino);
    fs.writeFileSync(path.join(destino, 'ORIGEM.txt'), origemTxt(s, nova));
    console.log(`instalada: ${s.id} → .claude/skills/${s.pasta}`);
  }
  fs.writeFileSync(TRAVA, JSON.stringify(nova, null, 2) + '\n');
}

export function verificar(trava = lerTrava(), base = SKILLS) {
  const erros = [];
  for (const s of trava.skills) {
    const pasta = path.join(base, s.pasta);
    if (!fs.existsSync(pasta)) { erros.push(`${s.id}: pasta ${s.pasta} sumiu`); continue; }
    if (!fs.existsSync(path.join(pasta, 'ORIGEM.txt'))) erros.push(`${s.id}: falta ORIGEM.txt`);
    const d = digitalDaPasta(pasta);
    if (d !== s.digital) erros.push(`${s.id}: o conteúdo mudou sem passar pela trava`);
  }
  return erros;
}

const [cmd, ...resto] = process.argv.slice(2);
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (cmd === 'conferir') conferir(resto);
  else if (cmd === 'instalar') instalar(resto);
  else if (cmd === 'verificar') {
    const erros = verificar();
    if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
    console.log(`ok: ${lerTrava().skills.length} skills do AAS ${lerTrava().tag} batem com a trava.`);
  } else {
    console.log('uso: node scripts/skills-aas.mjs conferir | instalar [--tag vX] [id ...] | verificar');
    process.exit(cmd ? 1 : 0);
  }
}
