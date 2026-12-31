// 0.47.1 · As esteiras do GitHub: ação presa ao commit, biblioteca sem script de instalação, e só uma máquina, que não roda código do
// projeto, pode publicar. Só lê os arquivos. Uso: node tests/esteiras-0.47.1.mjs · TRAMA_RAIZ=<outra cópia do código> confere aquela cópia.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import yaml from 'js-yaml';
const RAIZ = process.env.TRAMA_RAIZ || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), P = path.join(RAIZ, '.github', 'workflows');
let n = 0; const erros = [], ok = (c, m) => { n++; if (!c) erros.push(m); };
for (const f of fs.readdirSync(P)) {
  const t = fs.readFileSync(path.join(P, f), 'utf8'), y = yaml.load(t);
  for (const l of t.split(/\r?\n/).filter((x) => /\buses:/.test(x) && !/^\s*#/.test(x))) ok(/uses: [\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/.test(l), `${f}: ação solta: ${l.trim()}`);
  for (const l of t.split(/\r?\n/).filter((x) => /npm (?:ci|install|i)\b/.test(x) && !/^\s*#/.test(x))) ok(/--ignore-scripts/.test(l), `${f}: biblioteca pode rodar script: ${l.trim()}`);
  ok(y.permissions && y.permissions.contents === 'read', `${f}: por padrão, só lê o repositório`);
  for (const [j, d] of Object.entries(y.jobs)) {
    const escreve = Object.values(d.permissions ?? {}).includes('write'); ok(!escreve || (f === 'windows.yml' && j === 'publicar'), `${f}/${j}: escreve no repositório`);
    ok(!escreve || !d.steps.some((s) => /checkout|setup-node/.test(s.uses ?? '') || /\b(?:npm|npx|node|cargo)\b/.test(s.run ?? '')), `${f}/${j}: quem publica roda código do projeto`);
  }
}
const w = yaml.load(fs.readFileSync(path.join(P, 'windows.yml'), 'utf8')), p = w.jobs.publicar, quando = "startsWith(github.ref, 'refs/tags/v') || (github.ref == 'refs/heads/main' && contains(github.event.head_commit.message, '[release]'))";
ok(JSON.stringify([w.on.push.branches, w.on.push.tags]) === JSON.stringify([['main', 'claude/**'], ['v*']]), 'os gatilhos continuam os mesmos'); ok(p?.if === quando && p?.needs === 'build', 'publica nas mesmas horas de antes, e só depois de montar');
const ult = p?.steps.at(-1).with; ok(ult && ['release/*.exe', 'release/*.exe.blockmap', 'release/latest.yml'].every((x) => ult.files.includes(x)) && ult.tag_name === 'v${{ needs.build.outputs.version }}', 'os mesmos arquivos, com a mesma marca');
console.log(erros.length ? `esteiras: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}` : `esteiras: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
