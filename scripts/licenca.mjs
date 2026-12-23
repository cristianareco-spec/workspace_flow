#!/usr/bin/env node
// Licenças dos planos trama e tramapify. dev (0.41), sem servidor.
//
//   node scripts/licenca.mjs chaves
//     Cria o par de chaves uma vez. A chave SECRETA fica só neste computador, em
//     ~/.trama-licencas/privada.pem (fora do repositório; faça uma cópia de segurança num lugar seguro).
//     A chave PÚBLICA vai para src/data/licencaPublica.ts (pode ir para o repositório: ela só confere).
//
//   node scripts/licenca.mjs emitir --para "Nome da empresa" [--plano trama|dev] [--dias 365]
//     Mostra a licença para mandar ao cliente. Sem --plano, é a do trama. Sem --dias, não vence.
//
// Nunca mande a chave secreta para ninguém, nem cole em chat, e-mail ou repositório.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = path.join(os.homedir(), '.trama-licencas');
const privada = process.env.TRAMA_LICENCA_PRIVADA || path.join(pasta, 'privada.pem');
const arquivoPublica = path.join(raiz, 'src', 'data', 'licencaPublica.ts');
const b64u = (buf) => Buffer.from(buf).toString('base64url');
const arg = (nome) => { const i = process.argv.indexOf(nome); return i > 0 ? process.argv[i + 1] : undefined; };
const sair = (msg) => { console.error(msg); process.exit(1); };

const cmd = process.argv[2];
if (cmd === 'chaves') {
  if (fs.existsSync(privada)) sair(`Já existe uma chave secreta em ${privada}. Para não perder as licenças já emitidas, ela não é trocada.`);
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  fs.mkdirSync(path.dirname(privada), { recursive: true, mode: 0o700 });
  fs.writeFileSync(privada, privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o600 });
  const pub = publicKey.export({ format: 'jwk' }).x;
  const txt = fs.readFileSync(arquivoPublica, 'utf8').replace(/export const CHAVE_PUBLICA_LICENCA = '[^']*';/, `export const CHAVE_PUBLICA_LICENCA = '${pub}';`);
  fs.writeFileSync(arquivoPublica, txt);
  console.log(`Chave secreta guardada em ${privada}`);
  console.log('Faça uma cópia de segurança dela num lugar seguro: sem ela, não dá para emitir licenças novas.');
  console.log(`Chave pública gravada em ${path.relative(raiz, arquivoPublica)}. Faça o commit desse arquivo e gere uma versão nova do app.`);
} else if (cmd === 'emitir') {
  if (!fs.existsSync(privada)) sair('Não achei a chave secreta. Rode primeiro: node scripts/licenca.mjs chaves');
  const para = (arg('--para') || '').trim();
  if (!para) sair('Diga para quem é a licença: --para "Nome da empresa"');
  const plano = process.argv.includes('--plano') ? String(arg('--plano') || '') : 'trama';
  if (!['trama', 'dev'].includes(plano)) sair('O plano da licença é trama ou dev.');
  const dias = arg('--dias') ? Number(arg('--dias')) : undefined;
  if (dias !== undefined && !(dias > 0)) sair('--dias precisa ser um número maior que zero.');
  const dados = { plano, para: para.slice(0, 80), id: crypto.randomUUID().slice(0, 18), ...(dias ? { ate: Date.now() + dias * 86400000 } : {}) };
  const corpo = `trama1.${b64u(JSON.stringify(dados))}`;
  const chave = crypto.createPrivateKey(fs.readFileSync(privada));
  const assinatura = crypto.sign(null, Buffer.from(corpo), chave);
  console.log(`${corpo}.${b64u(assinatura)}`);
  console.error(`Licença ${dados.id} do plano ${plano === 'dev' ? 'tramapify. dev' : 'trama'} para ${dados.para}${dados.ate ? `, vale até ${new Date(dados.ate).toLocaleDateString('pt-BR')}` : ', sem vencimento'}.`);
} else {
  console.log('Uso:\n  node scripts/licenca.mjs chaves\n  node scripts/licenca.mjs emitir --para "Nome da empresa" [--plano trama|dev] [--dias 365]');
}
