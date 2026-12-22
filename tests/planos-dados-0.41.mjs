// 0.41: planos do kit (semente, trama, teia) e a licença assinada (regras puras + o script de emitir).
// Uso: node tests/planos-dados-0.41.mjs
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cobre, OFERTA, PLANOS, precoPorMes, RECURSOS, useAssinatura } from '../src/data/planos.ts';
import { COBRANCA_LIGADA } from '../src/data/pagamento.ts';
import { assinaturaDaLicenca, lerLicenca } from '../src/data/licenca.ts';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };

// O que o dono decidiu e só ele muda: preço, oferta e o padrão liberado
ok(precoPorMes('trama') === 'R$\u00a039,90 por mês' && PLANOS.teia.centavos === null, 'preços do kit: ' + precoPorMes('trama'));
ok(COBRANCA_LIGADA === false && OFERTA.mostrarGratis === false && OFERTA.diasDeTeste === 0, 'cobrança e oferta desligadas');
ok(useAssinatura.getState().plano === 'trama' && useAssinatura.getState().situacao === 'ativa', 'quem abre o app hoje está liberado');

// O que cada plano cobre
const pagos = Object.keys(RECURSOS).filter((r) => RECURSOS[r].exige === 'trama');
ok(['espacos', 'novelos', 'pipes', 'cena3d', 'automacoes', 'dev', 'equipe'].every((r) => pagos.includes(r)), 'recursos do plano trama: ' + pagos.join(', '));
ok(pagos.every((r) => cobre('trama', r) && cobre('teia', r) && !cobre('semente', r) && !cobre(null, r)), 'trama e teia cobrem; semente e sem plano, não');
ok(!cobre('trama', 'sso') && !cobre('trama', 'auditoria') && cobre('teia', 'sso'), 'login da empresa e auditoria ficam para a teia');
ok(Object.values(RECURSOS).every((r) => /\.$/.test(r.titulo) && /\.$/.test(r.texto) && !/!/.test(r.titulo + r.texto)), 'textos na voz da marca');

// Quem confirma o plano é a licença conferida
const boa = { ok: true, dados: { plano: 'trama', para: 'X', id: '1' } };
ok(assinaturaDaLicenca(null, false).plano === null && assinaturaDaLicenca({ ok: false, motivo: 'x' }, false).plano === null, 'sem licença boa: sem plano');
ok(assinaturaDaLicenca(null, true).plano === 'semente', 'com o grátis à mostra: semente');
ok(assinaturaDaLicenca(boa, false).plano === 'trama' && !assinaturaDaLicenca(boa, false).ate, 'licença boa: trama');
const comFim = { ok: true, dados: { ...boa.dados, ate: new Date(2030, 4, 9, 12).getTime() } };
ok(assinaturaDaLicenca(comFim, false, 0).ate === '2030-05-09', 'a data vai para Meu plano: ' + assinaturaDaLicenca(comFim, false, 0).ate);
ok(assinaturaDaLicenca(comFim, false, new Date(2031, 0, 1).getTime()).plano === null, 'vencida: sem plano');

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
ok(r.ok && r.dados.para === 'Padaria Sol' && r.dados.plano === 'trama' && !r.dados.ate, 'licença válida: ' + JSON.stringify(r));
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
