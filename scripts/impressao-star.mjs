#!/usr/bin/env node
// Prepara o programa do APK Star (star/, em Rust) para ir dentro do instalador. Roda no começo do "npm run dist:win".
//
//   node scripts/impressao-star.mjs [--plataforma win32] [--exigir]
//
// Constrói o programa com o cargo e deixa em star/target/pacote o que o instalador leva para resources/:
//   bin/apk-star.exe              o programa
//   licencas/apk-star.txt         a licença de cada biblioteca Rust que vai dentro dele
//   licencas/rust-biblioteca.html a da biblioteca padrão do Rust
// E grava electron/apk-star.json, a impressão do programa. Ela entra no app.asar, e o trama só abre o programa que bater com ela.
//
// Quem não tem Rust monta o trama do mesmo jeito: o instalador sai sem o programa, a impressão fica vazia, e o APK Star aparece
// como indisponível. O mesmo vale para quem monta o instalador do Windows em outro sistema. Com --exigir (ou TRAMA_STAR_EXIGIR=1,
// como no GitHub), faltar o programa é erro: uma versão publicada nunca sai sem ele.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), star = path.join(raiz, 'star');
const { impressaoDe } = createRequire(import.meta.url)('../electron/star-cliente.cjs');

/** As bibliotecas que vão dentro do programa: a partir dele, só o que ele usa de verdade (fora testes e montagem). */
export function dentroDoPrograma(meta) {
  const pacotes = new Map(meta.packages.map((p) => [p.id, p])), nos = new Map(meta.resolve.nodes.map((n) => [n.id, n]));
  const vistos = new Set(), fila = [meta.packages.find((p) => p.name === 'apk-star' && !p.source).id];
  while (fila.length) {
    const id = fila.pop();
    if (vistos.has(id)) continue;
    vistos.add(id);
    for (const d of nos.get(id).deps) if (d.dep_kinds.some((k) => k.kind === null)) fila.push(d.pkg);
  }
  return [...vistos].map((id) => pacotes.get(id)).filter((p) => p.source).sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
}

/** O arquivo de licenças. Texto repetido aparece uma vez e os outros apontam para ele. Biblioteca sem licença escrita é erro. */
export function licencas(pacotes) {
  const textos = new Map(), partes = [];
  for (const p of pacotes) {
    const pasta = path.dirname(p.manifest_path);
    const arquivos = fs.readdirSync(pasta).filter((f) => /^(?:un)?licen[sc]e|^copying|^notice/i.test(f) && fs.statSync(path.join(pasta, f)).isFile()).sort();
    if (!arquivos.length) throw new Error(`${p.name} ${p.version} não traz o texto da licença (${p.license ?? 'sem licença declarada'}).`);
    const linhas = [`${p.name} ${p.version}`, `Licença: ${p.license ?? 'no arquivo abaixo'}`, ...(p.repository ? [p.repository] : [])];
    for (const f of arquivos) {
      const t = fs.readFileSync(path.join(pasta, f), 'utf8').replace(/\r\n/g, '\n').trim(), onde = `${p.name} ${p.version}, ${f}`, igual = textos.get(t);
      if (igual) linhas.push('', `--- ${f}: igual ao de ${igual}`); else { textos.set(t, onde); linhas.push('', `--- ${f}`, '', t); }
    }
    partes.push(linhas.join('\n'));
  }
  return `O APK Star usa estas bibliotecas de código aberto.\nCada uma é de quem a fez, com a licença que vem junto dela.\n\n${partes.map((x) => `${'='.repeat(80)}\n${x}`).join('\n\n')}\n`;
}

/** É um programa de 64 bits deste sistema? */
export function serve(b, plataforma) {
  if (plataforma === 'win32') { try { const pe = b.readUInt32LE(0x3c); return b.toString('latin1', 0, 2) === 'MZ' && b.readUInt32LE(pe) === 0x4550 && b.readUInt16LE(pe + 4) === 0x8664; } catch { return false; } }
  return plataforma === 'linux' ? b.readUInt32BE(0) === 0x7f454c46 : true;
}

/** O cargo roda código de terceiros ao montar: chave, senha e certificado que estiverem no ambiente não vão com ele. */
function ambiente(plataforma) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/TOKEN|SECRET|PASSWORD|PASSWD|CSC_|PRIVATE|CREDENTIAL|API_?KEY/i.test(k)));
  // No Windows, o programa leva junto a biblioteca da Microsoft que o Rust usa: ela não vem em todo computador.
  if (plataforma === 'win32') env.RUSTFLAGS = `${env.RUSTFLAGS ?? ''} -C target-feature=+crt-static`.trim();
  return env;
}

export function preparar({ plataforma = process.platform, pacote = path.join(star, 'target', 'pacote'), saida = path.join(raiz, 'electron', 'apk-star.json'), conta = console.log } = {}) {
  const gravar = (x) => fs.writeFileSync(saida, `${JSON.stringify({ programa: 'apk-star', ...x }, null, 2)}\n`);
  // Primeiro, o estado sem programa: se algo falhar no meio, não sobra um programa antigo nem uma impressão que não é dele.
  fs.rmSync(pacote, { recursive: true, force: true });
  gravar({ sha256: null });
  if (plataforma !== process.platform) return `o programa para ${plataforma} só é montado em ${plataforma}`;
  const env = ambiente(plataforma), roda = (cmd, args, o = {}) => spawnSync(cmd, args, { cwd: star, env, encoding: 'utf8', maxBuffer: 256e6, windowsHide: true, ...o });
  if (roda('cargo', ['--version']).status !== 0) return 'o Rust (cargo) não está instalado neste computador';
  conta('APK Star: montando o programa em Rust…');
  if (roda('cargo', ['build', '--release', '--locked', '-p', 'apk-star'], { stdio: 'inherit' }).status !== 0) return 'o cargo não conseguiu montar o programa';
  const alvo = /^host: (\S+)$/m.exec(roda('rustc', ['-vV']).stdout ?? '')?.[1];
  const m = roda('cargo', ['metadata', '--format-version', '1', '--locked', ...(alvo ? ['--filter-platform', alvo] : [])]);
  if (m.status !== 0) return `o cargo não listou as bibliotecas: ${m.stderr.trim().slice(-400)}`;
  const meta = JSON.parse(m.stdout), nome = plataforma === 'win32' ? 'apk-star.exe' : 'apk-star', feito = path.join(meta.target_directory, 'release', nome), b = fs.readFileSync(feito);
  if (!serve(b, plataforma)) return 'o programa montado não é de 64 bits para este sistema';
  const v = /^apk-star (\S+) \(protocolo 1\)$/m.exec(roda(feito, ['--versao']).stdout ?? '')?.[1];
  if (!v) return 'o programa montado não abriu, ou fala outro protocolo';
  const lista = dentroDoPrograma(meta), avisos = licencas(lista);
  const doRust = path.join((roda('rustc', ['--print', 'sysroot']).stdout ?? '').trim(), 'share', 'doc', 'rust', 'COPYRIGHT-library.html');
  if (!fs.existsSync(doRust)) return 'faltou o arquivo de licenças da biblioteca padrão do Rust';
  for (const d of ['bin', 'licencas']) fs.mkdirSync(path.join(pacote, d), { recursive: true });
  fs.writeFileSync(path.join(pacote, 'licencas', 'apk-star.txt'), avisos);
  fs.copyFileSync(doRust, path.join(pacote, 'licencas', 'rust-biblioteca.html'));
  fs.writeFileSync(path.join(pacote, 'bin', nome), b, { mode: 0o755 });
  gravar({ versao: v, plataforma, ...impressaoDe(b) });
  conta(`APK Star ${v} pronto para o instalador: ${(b.length / 1e6).toFixed(1)} MB, ${lista.length} bibliotecas com licença.`);
  return '';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--plataforma'), exigir = process.argv.includes('--exigir') || process.env.TRAMA_STAR_EXIGIR === '1';
  let falta; try { falta = preparar(i > 0 ? { plataforma: process.argv[i + 1] } : {}); } catch (e) { falta = String(e?.message ?? e); }
  if (falta) {
    console[exigir ? 'error' : 'warn'](`APK Star: ${falta}.${exigir ? '' : ' O instalador vai sair sem ele, e o resto do trama fica igual.'}`);
    if (exigir) process.exit(1);
  }
}
