// As janelas que ninguém vê (0.45): a que fotografa as telas do projeto, a do Debug e as que leem uma página para a IA. Elas têm o
// tamanho que o trama pediu, também num monitor menor que isso (notebook de 1366×768, Windows com o zoom em 125%). Antes elas nasciam
// do tamanho da área livre do monitor: a foto saía cortada, e o site mostrava o desenho de tela menor.
// No Linux o ensaio abre num monitor de 1024×768; no Windows e no macOS, no monitor da máquina.
// Uso: node tests/janela-escondida-0.45.mjs
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const req = createRequire(import.meta.url), aqui = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-escondida-')), saida = path.join(tmp, 'saida.json');
let n = 0; const erros = [], igual = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) erros.push(`${m}: veio ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`); };
const args = [path.join(aqui, 'apoio', 'janela-escondida.cjs'), '--no-sandbox', `--user-data-dir=${path.join(tmp, 'dados')}`, `--saida=${saida}`], linux = process.platform === 'linux';
const filho = spawn(linux ? 'xvfb-run' : req('electron'), linux ? ['-a', '-s', '-screen 0 1024x768x24', req('electron'), ...args] : args, { stdio: ['ignore', 'ignore', 'pipe'] });
let disse = ''; filho.stderr.on('data', (d) => { disse = (disse + d).slice(-3000); }); const prazo = setTimeout(() => filho.kill(), 90_000), codigo = await new Promise((ok) => filho.on('exit', ok)); clearTimeout(prazo);
if (!fs.existsSync(saida)) { console.error(`As janelas não responderam (saída ${codigo}).\n${disse}`); process.exit(1); }
const o = JSON.parse(fs.readFileSync(saida, 'utf8')); fs.rmSync(tmp, { recursive: true, force: true });
igual(o.quebrou, undefined, 'o ensaio foi até o fim');
if (linux) igual(o.monitor, { width: 1024, height: 768 }, 'o monitor deste ensaio é menor que as janelas');
igual(o.retrato, { w: 640, h: 400, larga: true }, 'o retrato mostra a tela inteira, no desenho de computador');
igual(o.debug, { w: 512, h: 320, larga: true, larg: 1280, alt: 800 }, 'o Debug olha a tela na largura de computador, e a foto dele também');
igual(o.navegador, { captura: { w: 1280, h: 860, larga: true }, leitura: { w: 1366, h: 768, larga: true } }, 'a página que a IA pediu para ver vem no tamanho que ela pediu');
const tela = `monitor ${o.monitor?.width}×${o.monitor?.height}, livre ${o.livre?.width}×${o.livre?.height}, zoom ${o.zoom}`;
console.log(erros.length ? `janela-escondida (${tela}): ${erros.length} de ${n} falharam\n - ${erros.join('\n - ')}` : `janela-escondida (${tela}): ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
