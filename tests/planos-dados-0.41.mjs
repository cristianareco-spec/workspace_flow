// 0.41: planos Grátis e Pro e a licença assinada (regras puras + o script de emitir).
// Uso: node tests/planos-dados-0.41.mjs
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checar, planoAtual, usoDe, PLANOS, NO_PRO } from '../src/data/planos.ts';
import { lerLicenca } from '../src/data/licenca.ts';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };

// Limites do Grátis
const u = (espacos, novelos) => ({ espacos, novelos });
ok(checar('espaco', 'gratis', u(0, 0)) === null, 'Grátis: 1º espaço pode');
ok(/1 espaço ativo/.test(checar('espaco', 'gratis', u(1, 0)) ?? ''), 'Grátis: 2º espaço não');
ok(/Arquive/.test(checar('espaco', 'gratis', u(1, 0)) ?? ''), 'o limite diz como resolver sem pagar');
ok(checar('novelo', 'gratis', u(0, 1)) === null && checar('novelo', 'gratis', u(0, 2)) !== null, 'Grátis: até 2 novelos');
ok(checar('equipe', 'gratis', u(0, 0)) !== null && checar('plantonista', 'gratis', u(0, 0)) !== null, 'Grátis: sem equipe e sem Plantonista');
ok(checar('espaco', 'pro', u(500, 0)) === null && checar('equipe', 'pro', u(0, 0)) === null && checar('plantonista', 'pro', u(0, 0)) === null, 'Pro: libera');
ok(checar('novelo', 'pro', u(0, 40)) !== null, 'Pro: até 40 novelos (o que o app guarda)');
ok(checar('espaco', 'gratis', u(99, 99), true) === null, 'demonstração: sem limite');
ok(usoDe({ spaces: [{}, { arquivado: '2026-01-01' }, {}], novelos: [{}] }).espacos === 2, 'arquivados não contam');
ok(PLANOS.gratis.espacos === 1 && PLANOS.gratis.novelos === 2, 'números do Grátis');
ok(NO_PRO.length === 4 && NO_PRO.every((x) => x.titulo && x.texto && !/em breve/i.test(x.texto)), 'o Pro lista só o que existe');
ok(planoAtual(null) === 'gratis' && planoAtual({ ok: false }) === 'gratis', 'sem licença conferida: Grátis');
ok(planoAtual({ ok: true, dados: {} }) === 'pro', 'licença conferida: Pro');
ok(planoAtual({ ok: true, dados: { ate: 1000 } }, 2000) === 'gratis', 'licença vencida volta para o Grátis');

// Licença: emitida pelo script com uma chave de teste, conferida pelo app
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-lic-'));
const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
const priv = path.join(tmp, 'privada.pem');
fs.writeFileSync(priv, privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o600 });
const pub = publicKey.export({ format: 'jwk' }).x;
const emitir = (...a) => execFileSync(process.execPath, [path.join(raiz, 'scripts', 'licenca.mjs'), 'emitir', ...a], { env: { ...process.env, TRAMA_LICENCA_PRIVADA: priv }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const lic = emitir('--para', 'Padaria Sol');
ok(/^trama1\.[\w-]+\.[\w-]+$/.test(lic), 'formato da licença: ' + lic.slice(0, 30));
let r = await lerLicenca(lic, pub);
ok(r.ok && r.dados.para === 'Padaria Sol' && r.dados.plano === 'pro' && !r.dados.ate, 'licença válida: ' + JSON.stringify(r));
// trocar uma letra dos dados (tentar virar outra empresa) quebra a assinatura
const [p0, p1, p2] = lic.split('.');
const outra = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(p1, 'base64url').toString()), para: 'Outra' })).toString('base64url');
r = await lerLicenca(`${p0}.${outra}.${p2}`, pub);
ok(!r.ok && /não confere/.test(r.motivo), 'licença adulterada é recusada');
// chave pública de outro vendedor não aceita
const outraChave = crypto.generateKeyPairSync('ed25519').publicKey.export({ format: 'jwk' }).x;
ok(!(await lerLicenca(lic, outraChave)).ok, 'assinada por outra chave: recusada');
ok(!(await lerLicenca(lic, '')).ok, 'sem chave no app: não ativa');
ok(/não parece/.test((await lerLicenca('qualquer coisa', pub)).motivo ?? ''), 'texto qualquer: mensagem clara');
ok(!(await lerLicenca('', pub)).ok, 'vazio: não ativa');
// com validade
const comData = emitir('--para', 'Loja Lua', '--dias', '30');
r = await lerLicenca(comData, pub);
ok(r.ok && r.dados.ate > Date.now() + 29 * 86400000, 'licença de 30 dias');
r = await lerLicenca(comData, pub, Date.now() + 31 * 86400000);
ok(!r.ok && /venceu/.test(r.motivo), 'depois de 30 dias, vencida: ' + JSON.stringify(r));
// a chave pública do repositório nunca é a de teste e o repositório não tem chave secreta
ok(!fs.readFileSync(path.join(raiz, 'src/data/licencaPublica.ts'), 'utf8').includes(pub), 'chave de teste fora do app');
const rastreados = execFileSync('git', ['ls-files'], { cwd: raiz, encoding: 'utf8' }).split('\n').filter(Boolean);
const comChave = rastreados.filter((f) => { try { return /-----BEGIN [A-Z ]*PRIVATE KEY-----\s*[A-Za-z0-9+/=]{40}/.test(fs.readFileSync(path.join(raiz, f), 'utf8')); } catch { return false; } });
ok(!rastreados.some((f) => f.endsWith('.pem')) && comChave.length === 0, 'nenhuma chave secreta no repositório: ' + comChave.join(', '));
fs.rmSync(tmp, { recursive: true, force: true });

if (falhas) { console.log(`planos-dados: ${falhas} falha(s)`); process.exit(1); }
console.log('planos-dados: sem erros');
