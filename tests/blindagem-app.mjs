// Blindagem do app empacotado (0.33). Roda depois do empacotamento: no Windows pelo GitHub Actions, antes de publicar.
// 1. Confere as travas gravadas no executável.
// 2. O app limpo abre e monta a tela (é o que garante que a blindagem não trava quem nunca mexeu em nada).
// 3. Aberto em modo de inspeção, recusa e sai.
// 4. Com o app.asar alterado, não abre (Windows e macOS; o Electron não confere no Linux).
// Uso: node tests/blindagem-app.mjs [pasta do app desempacotado, ex.: release/win-unpacked]
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const req = createRequire(import.meta.url);
const { getCurrentFuseWire } = req('@electron/fuses');
const asar = req('@electron/asar');

const pasta = path.resolve(process.argv[2] || (process.platform === 'win32' ? 'release/win-unpacked' : 'release/linux-unpacked'));
const acharExe = (dir) => {
  if (process.platform === 'win32') return fs.readdirSync(dir).filter((f) => /\.exe$/i.test(f) && !/uninstall/i.test(f)).map((f) => path.join(dir, f))[0];
  return fs.readdirSync(dir).map((f) => path.join(dir, f)).find((f) => { const st = fs.statSync(f); return st.isFile() && (st.mode & 0o111) && !/\.(so|pak|bin|dat|json)(\.|$)/.test(f) && !/chrome[-_]|crashpad/.test(path.basename(f)); });
};
let ok = 0; const falhas = [];
const t = (nome, cond, extra = '') => { console.log(`${cond ? 'ok   ' : 'FALHA'} ${nome}${extra ? ` (${extra})` : ''}`); if (cond) ok++; else falhas.push(nome); };
const abrir = (exe, extra = []) => {
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-blind-'));
  const r = spawnSync(exe, ['--verificar-inicio', `--user-data-dir=${ud}`, ...(process.platform === 'linux' ? ['--no-sandbox'] : []), ...extra], { timeout: 90000, stdio: 'pipe', windowsHide: true });
  return { codigo: r.status, sinal: r.signal, saida: String(r.stderr || '').slice(-300) };
};

const exe = acharExe(pasta);
t('executável encontrado', !!exe, exe || pasta);
if (!exe) process.exit(1);

// 1. Travas
const fio = await getCurrentFuseWire(exe);
const liga = (i) => fio[i] === '1'.charCodeAt(0) || fio[i] === '1';
t('Electron como Node continua (MCP do Claude e do Codex)', liga(0));
t('contas do navegador cifradas no disco', liga(1));
t('NODE_OPTIONS ignorado', !liga(2));
t('--inspect ignorado', !liga(3));
t('conferência do app.asar ligada', liga(4));
t('só carrega o app de dentro do app.asar', liga(5));

// 2. Limpo abre
const limpo = abrir(exe);
t('app sem alteração abre e monta a tela', limpo.codigo === 0, JSON.stringify(limpo));

// 3. Modo de inspeção
const insp = abrir(exe, ['--remote-debugging-port=9555']);
t('aberto com porta de depuração: recusa', insp.codigo === 3, JSON.stringify(insp));

// 4. Arquivo alterado
if (process.platform === 'linux') console.log('-    conferência de app.asar alterado: o Electron só faz no Windows e no macOS');
else {
  const copia = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-mexido-'));
  fs.cpSync(pasta, copia, { recursive: true });
  const res = path.join(copia, 'resources');
  const aberto = path.join(copia, 'aberto');
  asar.extractAll(path.join(res, 'app.asar'), aberto);
  const pj = path.join(aberto, 'package.json');
  fs.writeFileSync(pj, fs.readFileSync(pj, 'utf8').replace('"description"', '"descricao_alterada": true, "description"'));
  await asar.createPackage(aberto, path.join(res, 'app.asar'));
  const mexido = abrir(path.join(copia, path.basename(exe)));
  t('app com o código alterado não abre', mexido.codigo !== 0, JSON.stringify(mexido));
}

console.log(`blindagem: ${ok} ok, ${falhas.length} falha(s)`);
process.exit(falhas.length ? 1 : 0);
