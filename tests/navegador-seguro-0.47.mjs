// As páginas e as permissões do navegador do trama, atacadas num Electron de verdade (0.47.1): microfone, certificado digital, barra de
// endereço, caixas de mensagem, leitura da IA, downloads e arquivo local. Tudo com páginas daqui mesmo: nada sai para a internet.
// Uso: xvfb-run -a -s "-screen 0 1400x960x24" node tests/navegador-seguro-0.47.mjs [grupo|todos] [--codigo=pasta electron de outra versão]
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const raiz = path.resolve(import.meta.dirname, '..'), electron = createRequire(import.meta.url)('electron'), args = process.argv.slice(2), codigo = args.find((a) => a.startsWith('--codigo='))?.slice(9) ?? path.join(raiz, 'electron');
const TODOS = ['permissoes', 'permissoes2', 'barra', 'caixas', 'escondida', 'leitura', 'leitura2', 'baixar', 'arquivo', 'certificado'], quer = args.find((a) => !a.startsWith('--')) ?? 'todos', grupos = quer === 'todos' ? TODOS : quer === 'permissoes2' ? ['permissoes', 'permissoes2'] : [quer];
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-seguro-')); let n = 0, falhas = 0;
/** Certificados de mentira, feitos na hora e guardados num cofre só deste ensaio. */
function chaves(casa) {
  const k = path.join(base, 'k'), db = path.join(casa, '.pki', 'nssdb'); fs.mkdirSync(k, { recursive: true }); fs.mkdirSync(db, { recursive: true }); const o = (...a) => execFileSync('openssl', a, { cwd: k, stdio: 'ignore' }), c = (...a) => execFileSync(a[0], a.slice(1), { cwd: k, stdio: 'ignore' });
  o('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=Autoridade de ensaio', '-keyout', 'ca.key', '-out', 'ca.crt'); o('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-keyout', 'srv.key', '-out', 'srv.crt');
  o('req', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=PESSOA DE ENSAIO:12345678909', '-keyout', 'cli.key', '-out', 'cli.csr'); fs.writeFileSync(path.join(k, 'ext'), 'extendedKeyUsage=clientAuth\nkeyUsage=digitalSignature\n'); o('x509', '-req', '-in', 'cli.csr', '-CA', 'ca.crt', '-CAkey', 'ca.key', '-CAcreateserial', '-days', '2', '-extfile', 'ext', '-out', 'cli.crt');
  o('pkcs12', '-export', '-inkey', 'cli.key', '-in', 'cli.crt', '-certfile', 'ca.crt', '-name', 'pessoa', '-passout', 'pass:x', '-out', 'cli.p12'); c('certutil', '-d', `sql:${db}`, '-N', '--empty-password'); c('certutil', '-d', `sql:${db}`, '-A', '-t', 'C,C,C', '-n', 'ca', '-i', 'ca.crt'); c('pk12util', '-d', `sql:${db}`, '-i', 'cli.p12', '-W', 'x'); return k;
}
for (const g of grupos) {
  const dados = path.join(base, g.startsWith('permissoes') ? 'permissoes' : g), saida = path.join(base, `${g}.json`), casa = path.join(base, `casa-${g}`); fs.mkdirSync(dados, { recursive: true }); fs.mkdirSync(casa, { recursive: true }); let k = '';
  if (g === 'certificado') try { k = chaves(casa); } catch { console.log('-- certificado: faltam openssl e certutil neste computador. Não foi testado.'); continue; }
  const r = spawnSync(electron, ['--no-sandbox', '--disable-gpu', path.join(raiz, 'tests', 'apoio', 'navegador-seguro.cjs'), `--codigo=${codigo}`, `--dados=${dados}`, `--grupo=${g}`, `--saida=${saida}`, `--chaves=${k}`], { env: { ...process.env, HOME: casa, ELECTRON_RUN_AS_NODE: undefined }, encoding: 'utf8', timeout: 100000 });
  const l = fs.existsSync(saida) ? JSON.parse(fs.readFileSync(saida, 'utf8')) : [{ ok: false, nome: 'o Electron não respondeu', veio: String(r.stderr).slice(-600) }];
  for (const x of l) { n++; if (!x.ok) falhas++; if (!x.ok || args.includes('--tudo')) console.log(`${x.ok ? 'ok    ' : 'FALHOU'} [${g}] ${x.nome}${x.veio ? `\n         veio: ${x.veio}` : ''}`); }
  if (args.includes('--ruido')) console.log(r.stdout.slice(-3000), r.stderr.slice(-3000));
}
fs.rmSync(base, { recursive: true, force: true });
console.log(falhas ? `navegador-seguro: ${falhas} de ${n} falharam` : `navegador-seguro: ${n} conferências, tudo certo`); process.exit(falhas ? 1 : 0);
