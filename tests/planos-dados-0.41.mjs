/**
 * Planos e travas (0.41): com o plano padrão nada fica trancado; sem plano, só CRIAR é travado; a IA recebe uma frase, não uma janela.
 * No fim, a licença assinada: emitida pelo script com uma chave de teste e conferida pelo app, sem internet.
 *   node --experimental-strip-types tests/planos-dados-0.41.mjs
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs, { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as P from '../src/data/planos.ts';
import * as T from '../src/data/travas.ts';
import { COBRANCA_LIGADA, assinarPlano } from '../src/data/pagamento.ts';
import * as D from '../src/data/planoDev.ts';
import { assinaturaDaLicenca, lerLicenca } from '../src/data/licenca.ts';
import { ICONES_DEV } from '../src/components/plano/iconesDev.ts';
const erros = []; let n = 0; const ok = (v, o) => { n++; if (!v) erros.push(o); };
const janela = () => P.useJanelaPlano.getState().janela, plano = (p) => { P.definirAssinatura({ plano: p, situacao: 'ativa' }); P.fecharPlano(); };

// ---- o que o dono não pediu para mudar
ok(P.PLANOS.trama.centavos === 3990 && P.PLANOS.semente.centavos === 0 && P.PLANOS.teia.centavos === null, 'preços como vieram no kit');
ok(COBRANCA_LIGADA === false && P.OFERTA.mostrarGratis === false && P.OFERTA.diasDeTeste === 0, 'cobrança desligada, sem grátis e sem teste');
ok(P.useAssinatura.getState().plano === 'trama' && P.useAssinatura.getState().livre === true, 'todo mundo começa liberado enquanto a cobrança não existe');
ok(P.PLANOS.dev.centavos === 19790 && P.precoPorMes('dev') === 'R$\u00a0197,90 por mês' && P.PLANOS.dev.nome === 'tramapify. dev', 'o plano de desenvolvimento, com o preço que o dono deu');
await assinarPlano('trama').then(() => ok(false, 'sem cobrança ligada, assinar não pode dar certo'), (e) => ok(/não está ligada/.test(e.message), 'assinar avisa que a cobrança não está ligada'));

// ---- a licença é conferida desde a abertura: quem faz isso trabalha só por ser carregado, então tem de vir junto com o app, e não só com a tela de Ajustes
const raiz = fileURLToPath(new URL('..', import.meta.url)), junto = new Set(), fila = ['src/main.tsx'];
while (fila.length) {
  const f = fila.pop(); if (junto.has(f)) continue; junto.add(f);
  for (const [, de] of readFileSync(path.join(raiz, f), 'utf8').matchAll(/^(?:import|export)\s(?!type\b)(?:[^'";]*?\sfrom\s+)?'(\.[^']+)'/gm)) { const b = path.posix.join(path.posix.dirname(f), de), achou = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((x) => b + x).find((x) => /\.tsx?$/.test(x) && fs.existsSync(path.join(raiz, x))); if (achou) fila.push(achou); }
}
ok(junto.has('src/data/plano.ts') && !junto.has('src/screens/Ajustes.tsx') && junto.size > 100, `a conferência da licença vem na abertura do app (${junto.size} arquivos na abertura)`);

// ---- plano padrão: nada trancado para quem já usa
const CARDS = [['novelo'], ['mutirao'], ['pipe'], ['crm'], ['build'], ['cena'], ['dev', 'terminal'], ['dev', 'frota'], ['dev', 'n8n'], ['dev', 'passo'], ['dev', 'crm'], ['note'], ['step'], ['web'], ['dev', 'notion'], ['dev', 'clickup']];
for (const [t, k] of CARDS) { ok(T.liberado(T.recursoDoCard(t, k)) && !T.recusaDaIA(T.recursoDoCard(t, k)), `padrão: ${t} ${k ?? ''} livre`); }
let fez = 0; T.comEspaco(50, () => fez++); P.comPlano('automacoes', () => fez++); P.comPlano('dev', () => fez++);
ok(fez === 3 && janela() === null && T.recusaDeEspaco(50) === null, 'padrão: espaços sem limite, automações e modo dev livres, nenhuma janela');

// ---- sem plano: criar é travado, o resto não
plano(null);
for (const [t, k, r] of [['novelo', '', 'novelos'], ['mutirao', '', 'novelos'], ['pipe', '', 'pipes'], ['dev', 'crm', 'pipes'], ['build', '', 'cena3d'], ['cena', '', 'cena3d'], ['casa', '', 'cena3d'], ['dev', 'n8n', 'automacoes'], ['dev', 'terminal', 'dev'], ['dev', 'frota', 'dev']]) {
  P.fecharPlano(); ok(T.recursoDoCard(t, k) === r, `${t} ${k} pede ${r}`); ok(!T.liberado(T.recursoDoCard(t, k)) && janela()?.recurso === r, `${t} ${k} abre a janela certa`);
}
for (const [t, k] of [['note'], ['step'], ['web'], ['widget'], ['dev', 'notion'], ['dev', 'clickup']]) ok(T.recursoDoCard(t, k) === null, `${t} ${k ?? ''} é livre em qualquer plano`);
P.fecharPlano(); fez = 0; T.comEspaco(0, () => fez++); ok(fez === 0 && janela()?.recurso === 'espacos', 'sem plano nenhum espaço novo');
P.fecharPlano(); const frase = T.recusaDosCards([{ type: 'note', data: {} }, { type: 'pipe', data: {} }]);
ok(/Pipes e CRM/.test(frase) && /plano trama/.test(frase) && /Nada foi criado/.test(frase) && janela() === null, 'a IA recebe a frase e a janela não abre no meio da conversa');
ok(T.recusaDosCards([{ type: 'note', data: {} }]) === null, 'o que é livre a IA continua criando'); ok(/Espaços/.test(T.recusaDeEspaco(0)), 'a IA também não cria espaço sem plano');

// ---- semente: um espaço
plano('semente'); fez = 0; T.comEspaco(0, () => fez++); ok(fez === 1 && T.recusaDeEspaco(0) === null, 'grátis: o primeiro espaço entra'); T.comEspaco(1, () => fez++); ok(fez === 1 && janela()?.recurso === 'espacos' && /plano trama/.test(T.recusaDeEspaco(1)), 'grátis: o segundo pede o plano');
P.definirAssinatura({ plano: 'dev', situacao: 'atrasada' }); ok(T.liberado('dev'), 'conta atrasada continua com acesso');
ok(T.recusaDaIA('sso') && !P.cobre('trama', 'sso') && !P.cobre('trama', 'auditoria') && P.cobre('teia', 'sso') && P.cobre('teia', 'pipes') && P.cobre('teia', 'equipe'), 'a teia cobre tudo do trama e o que é de empresa');
ok(Object.values(P.RECURSOS).every((r) => /\.$/.test(r.titulo) && /\.$/.test(r.texto)), 'o que cada trava diz termina com ponto');

// ---- tramapify. dev: nada de desenvolvimento é grátis, e quem assina leva o trama inteiro junto
ok(['semente', 'trama', 'teia'].every((p) => !P.cobre(p, 'dev')) && P.cobre('dev', 'dev'), 'só o tramapify. dev cobre desenvolvimento');
ok(['espacos', 'novelos', 'pipes', 'cena3d', 'automacoes', 'equipe'].every((r) => P.cobre('dev', r) && P.cobre('trama', r)) && !P.cobre('dev', 'sso') && !P.cobre(null, 'espacos'), 'o tramapify. dev traz tudo do plano trama e nada do que é de empresa');
ok(!P.PLANOS.trama.contem.some((i) => /desenvolvedor|GitHub/i.test(i.texto)) && P.PLANOS.trama.naoContem.some((i) => i.icone === 'dev'), 'o plano trama diz que desenvolvimento não está nele');
plano('trama'); ok(!P.useAssinatura.getState().livre, 'assinou: a folga acaba'); fez = 0; P.comPlano('dev', () => fez++);
ok(fez === 0 && janela()?.recurso === 'dev' && /tramapify\. dev/.test(T.recusaDaIA('dev')), 'no plano trama, criar algo de desenvolvimento abre o tramapify. dev');
ok(CARDS.filter(([t, k]) => T.recursoDoCard(t, k) !== 'dev').every(([t, k]) => T.liberado(T.recursoDoCard(t, k))), 'e o resto do trama continua livre');
plano('dev'); ok(CARDS.every(([t, k]) => T.liberado(T.recursoDoCard(t, k))) && janela() === null, 'no tramapify. dev tudo abre');
// a lista do plano só promete o que existe: cada item pronto tem o tópico dele no guia
const guia = readFileSync(new URL('../src/docs/guia.ts', import.meta.url), 'utf8'), prontos = D.PRONTO_DEV.flatMap((g) => g.itens), todos = [...prontos, ...D.EM_CONSTRUCAO];
for (const i of prontos) ok(i.guia && guia.includes(`id: '${i.guia}'`), `“${i.texto}” está no plano sem tópico no guia (${i.guia})`);
for (const i of todos) ok(ICONES_DEV[i.icone] && i.nota.length <= 39 && i.texto.length <= 32, `“${i.texto}”: ícone do kit e texto curto`);
ok(new Set(todos.map((i) => i.texto)).size === todos.length && D.EM_CONSTRUCAO.length >= 1 && prontos.length >= 15, 'nada repetido, e o que está em construção aparece separado');
ok(!/\bAPI p|SDK|webhook|\bCLI\b|requisi/i.test(JSON.stringify(todos)), 'o plano não promete o que o trama não tem');

// ---- quem confirma o plano é a licença conferida
const boa = { ok: true, dados: { plano: 'trama', para: 'X', id: '1' } }, comFim = { ok: true, dados: { ...boa.dados, ate: new Date(2030, 4, 9, 12).getTime() } };
ok(assinaturaDaLicenca(null, false).plano === null && assinaturaDaLicenca({ ok: false, motivo: 'x' }, false).plano === null, 'sem licença boa: sem plano');
ok(assinaturaDaLicenca(null, true).plano === 'semente', 'com o grátis à mostra: semente');
ok(assinaturaDaLicenca(boa, false).plano === 'trama' && !assinaturaDaLicenca(boa, false).ate, 'licença boa: trama');
ok(assinaturaDaLicenca({ ok: true, dados: { ...boa.dados, plano: 'dev' } }, false).plano === 'dev', 'licença do tramapify. dev libera o tramapify. dev');
ok(assinaturaDaLicenca(comFim, false, 0).ate === '2030-05-09', 'a data vai para Meu plano: ' + assinaturaDaLicenca(comFim, false, 0).ate);
ok(assinaturaDaLicenca(comFim, false, new Date(2031, 0, 1).getTime()).plano === null, 'vencida: sem plano');

// ---- licença emitida pelo script com uma chave de teste, conferida pelo app
{
  const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-lic-')), priv = path.join(tmp, 'privada.pem');
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519'), pub = publicKey.export({ format: 'jwk' }).x;
  fs.writeFileSync(priv, privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o600 });
  const emitir = (...a) => execFileSync(process.execPath, [path.join(raiz, 'scripts', 'licenca.mjs'), 'emitir', ...a], { env: { ...process.env, TRAMA_LICENCA_PRIVADA: priv }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const lic = emitir('--para', 'Padaria Sol'); let r = await lerLicenca(lic, pub);
  ok(/^trama1\.[\w-]+\.[\w-]+$/.test(lic), 'formato da licença: ' + lic.slice(0, 30));
  ok(r.ok && r.dados.para === 'Padaria Sol' && r.dados.plano === 'trama' && !r.dados.ate, 'licença válida, do plano trama quando não se diz outro: ' + JSON.stringify(r));
  r = await lerLicenca(emitir('--para', 'Estúdio Lua', '--plano', 'dev'), pub); ok(r.ok && r.dados.plano === 'dev' && assinaturaDaLicenca(r, false).plano === 'dev', 'licença do plano dev: ' + JSON.stringify(r));
  for (const p of ['teia', 'semente', '']) { let deu = true; try { emitir('--para', 'X', '--plano', p); } catch { deu = false; } ok(!deu, `o script não emite licença do plano “${p}”`); }
  // trocar os dados (outra empresa, plano mais caro) quebra a assinatura
  const [p0, p1, p2] = lic.split('.'), dados = JSON.parse(Buffer.from(p1, 'base64url').toString()), com = (x) => `${p0}.${Buffer.from(JSON.stringify({ ...dados, ...x })).toString('base64url')}.${p2}`;
  for (const x of [{ para: 'Outra' }, { plano: 'dev' }]) { r = await lerLicenca(com(x), pub); ok(!r.ok && /não confere/.test(r.motivo), 'licença adulterada é recusada: ' + JSON.stringify(x)); }
  // assinada de verdade, mas de um plano que licença nenhuma libera
  { const corpo = `trama1.${Buffer.from(JSON.stringify({ ...dados, plano: 'teia' })).toString('base64url')}`, a = crypto.sign(null, Buffer.from(corpo), privateKey).toString('base64url'); r = await lerLicenca(`${corpo}.${a}`, pub); ok(!r.ok && /não confere/.test(r.motivo), 'plano que não é de licença: recusado'); }
  ok(!(await lerLicenca(lic, crypto.generateKeyPairSync('ed25519').publicKey.export({ format: 'jwk' }).x)).ok, 'assinada por outra chave: recusada');
  ok(!(await lerLicenca(lic, '')).ok && !(await lerLicenca('', pub)).ok, 'sem chave no app, ou campo vazio: não ativa'); ok(/não parece/.test((await lerLicenca('qualquer coisa', pub)).motivo ?? ''), 'texto qualquer: mensagem clara');
  const comData = emitir('--para', 'Loja Lua', '--dias', '30'); r = await lerLicenca(comData, pub); ok(r.ok && r.dados.ate > Date.now() + 29 * 86400000, 'licença de 30 dias');
  r = await lerLicenca(comData, pub, Date.now() + 31 * 86400000); ok(!r.ok && /venceu/.test(r.motivo), 'depois de 30 dias, vencida: ' + JSON.stringify(r));
  // a chave pública do repositório nunca é a de teste, e o repositório não tem chave secreta
  ok(!readFileSync(path.join(raiz, 'src/data/licencaPublica.ts'), 'utf8').includes(pub), 'chave de teste fora do app');
  const rastreados = execFileSync('git', ['ls-files'], { cwd: raiz, encoding: 'utf8' }).split('\n').filter(Boolean), comChave = rastreados.filter((f) => { try { return /-----BEGIN [A-Z ]*PRIVATE KEY-----\s*[A-Za-z0-9+/=]{40}/.test(readFileSync(path.join(raiz, f), 'utf8')); } catch { return false; } });
  ok(!rastreados.some((f) => f.endsWith('.pem')) && comChave.length === 0, 'nenhuma chave secreta no repositório: ' + comChave.join(', '));
  fs.rmSync(tmp, { recursive: true, force: true });
}

// ---- todo card da IA passa pela mesma porta
const ia = readFileSync(new URL('../src/ai/tools.ts', import.meta.url), 'utf8');
ok((ia.match(/replaceBoard\(/g) ?? []).length === 1 && (ia.match(/\.createSpace\(/g) ?? []).length === 1, 'na IA, só a porta conferida grava quadro e cria espaço');
// ---- voz da marca nos textos do plano
const textos = JSON.stringify([P.PLANOS, P.RECURSOS, D.PRONTO_DEV, D.EM_CONSTRUCAO]); ok(!/!/.test(textos) && !/\bTrama\b/.test(textos), 'sem exclamação e "trama" minúsculo');
console.log(erros.length ? 'FALHOU\n- ' + erros.join('\n- ') : `planos-dados: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
