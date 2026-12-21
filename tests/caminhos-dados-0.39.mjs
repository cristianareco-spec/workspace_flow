// 0.39: achar Claude Code, Codex e Gemini onde eles estão de verdade.
// - Lê a saída do registro do Windows (PATH do usuário e do sistema) e troca %VAR%.
// - Acha o programa numa pasta extra e devolve null quando não existe.
// - O env dos filhos mantém o nome da chave do PATH ("Path" no Windows) e inclui as pastas conhecidas.
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const c = createRequire(import.meta.url)('../electron/caminhos.cjs');
const erros = []; const ok = (v, m) => { if (!v) erros.push(m); };

const saida = [
  'HKEY_CURRENT_USER\\Environment',
  '    Path    REG_EXPAND_SZ    %USERPROFILE%\\AppData\\Roaming\\npm;C:\\Tools\\bin',
  '    NVM_SYMLINK    REG_SZ    C:\\nvm4w\\nodejs',
  '    TEMP    REG_EXPAND_SZ    %USERPROFILE%\\AppData\\Local\\Temp',
  '',
].join('\r\n');
const v = c.lerSaidaReg(saida);
ok(v.PATH === '%USERPROFILE%\\AppData\\Roaming\\npm;C:\\Tools\\bin', 'PATH do registro: ' + v.PATH);
ok(v.NVM_SYMLINK === 'C:\\nvm4w\\nodejs', 'NVM_SYMLINK: ' + v.NVM_SYMLINK);
ok(Object.keys(c.lerSaidaReg('lixo\nsem nada')).length === 0, 'saída sem valores deveria dar vazio');
ok(c.expandir('%TRAMA_X%\\bin', { TRAMA_X: 'C:\\A' }) === 'C:\\A\\bin', 'expandir com variável do registro');
ok(c.expandir('%NAO_EXISTE_TRAMA%\\x', {}) === '%NAO_EXISTE_TRAMA%\\x', 'variável desconhecida fica como está');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-cam-'));
const prog = path.join(dir, 'tramaprog-teste');
fs.writeFileSync(prog, '#!/bin/sh\necho 1\n'); fs.chmodSync(prog, 0o755);
ok(c.acharPrograma('tramaprog-teste', [dir]) === prog, 'não achou o programa na pasta extra');
ok(c.acharPrograma('tramaprog-que-nao-existe', [dir]) === null, 'achou programa que não existe');

const env = c.envComPath({ Path: '/x', OUTRA: '1' });
ok('Path' in env && !('PATH' in env), 'env deveria manter a chave "Path"');
ok(env.OUTRA === '1', 'env perdeu outra variável');
const conhecidas = c._pastasConhecidas();
ok(conhecidas.some((d) => d.endsWith(path.join('.local', 'bin'))), 'faltou ~/.local/bin (instalador do Claude Code)');
fs.rmSync(dir, { recursive: true, force: true });

// Revisão 0.39: o app de desktop (Claude.exe, Codex.exe na raiz) nunca passa por Claude Code ou Codex.
const app = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-app-'));
fs.writeFileSync(path.join(app, 'claude'), 'app');
fs.mkdirSync(path.join(app, 'claude-code', '2.1.0'), { recursive: true });
fs.writeFileSync(path.join(app, 'claude-code', '2.1.0', 'claude'), 'cli');
ok(c.buscaRasa(app, ['claude'], 0, c.doCli('claude')) === path.join(app, 'claude-code', '2.1.0', 'claude'), 'pegou o app do Claude em vez do Claude Code');
const soApp = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-app-'));
fs.writeFileSync(path.join(soApp, 'claude'), 'app');
ok(c.buscaRasa(soApp, ['claude'], 0, c.doCli('claude')) === null, 'só com o app do Claude, achou um "Claude Code"');
fs.mkdirSync(path.join(soApp, 'resources', 'bin'), { recursive: true });
fs.writeFileSync(path.join(soApp, 'resources', 'bin', 'codex'), 'cli');
ok(c.buscaRasa(soApp, ['codex'], 0, c.doCli('codex')) === path.join(soApp, 'resources', 'bin', 'codex'), 'não achou o codex dentro de resources');
fs.rmSync(app, { recursive: true, force: true }); fs.rmSync(soApp, { recursive: true, force: true });
// variável que traz outra
ok(c.expandir('%PNPM_HOME%', { PNPM_HOME: '%TRAMA_BASE%\\pnpm', TRAMA_BASE: 'C:\\L' }) === 'C:\\L\\pnpm', 'expandir em duas passadas: ' + c.expandir('%PNPM_HOME%', { PNPM_HOME: '%TRAMA_BASE%\\pnpm', TRAMA_BASE: 'C:\\L' }));
ok(c.expandir('%A%', { A: '%A%' }) === '%A%', 'variável que aponta para ela mesma não trava');

if (erros.length) { console.error('caminhos:\n - ' + erros.join('\n - ')); process.exit(1); }
console.log('caminhos: sem erros');
