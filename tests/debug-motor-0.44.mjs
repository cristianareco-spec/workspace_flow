// Debug (0.44): o motor inteiro (electron/debug.cjs) com o Electron de verdade. A pessoa entra na página do próprio sistema,
// dentro da janela do trama, e a visita usa essa entrada. O que este ensaio prova:
//  - a senha não passa pelo trama; a entrada some quando o app fecha, ou vai cifrada para o cofre se a pessoa pedir;
//  - funciona com entrada por cookie, com a que mora só na aba e com o servidor que pede usuário e senha antes de tudo;
//  - o sistema de verdade só é visitado com a palavra da pessoa; nada é gravado; nenhuma janela aparece.
// Uso: node tests/debug-motor-0.44.mjs   (no Linux, dentro de xvfb-run)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const req = createRequire(import.meta.url), aqui = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-debug-motor-')), saida = path.join(tmp, 'saida.json');
let n = 0; const erros = [];
const igual = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) erros.push(`${m}: veio ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`); };
const filho = spawn(req('electron'), [path.join(aqui, 'apoio', 'debug-motor.cjs'), '--no-sandbox', `--user-data-dir=${path.join(tmp, 'perfil')}`, `--dados=${path.join(tmp, 'dados')}`, `--saida=${saida}`], { stdio: ['ignore', 'ignore', 'pipe'] });
let disse = ''; filho.stderr.on('data', (d) => { disse = (disse + d).slice(-4000); });
const prazo = setTimeout(() => filho.kill(), 400_000), codigo = await new Promise((ok) => filho.on('exit', ok)); clearTimeout(prazo);
if (!fs.existsSync(saida)) { console.error(`O motor do Debug não respondeu (saída ${codigo}).\n${disse}`); process.exit(1); }
const o = JSON.parse(fs.readFileSync(saida, 'utf8')), marcasNoDisco = req('./apoio/marcas-no-disco.cjs');
// com o app fechado ninguém segura arquivo nenhum: o que o disco guarda aparece inteiro, no Windows também
let fechado; for (let i = 0; i < 40; i++) { fechado = marcasNoDisco([path.join(tmp, 'perfil'), path.join(tmp, 'dados')]); if (!fechado.presos.length) break; await new Promise((r) => setTimeout(r, 150)); }
fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
igual(o.quebrou, undefined, 'o ensaio foi até o fim');

/* ---------- a lista e a entrada ---------- */
igual([o.vazio, o.outro], [{ protegido: true, config: { guardar: 'cifrado', fotos: true }, sistemas: [] }, 'NÃO: Sem permissão.'], 'começa vazio, e só a janela do trama fala com o motor');
igual([o.loja.nome, o.loja.ambiente, o.loja.limite, o.loja.lembrar], ['Loja', 'maquina', 60, false], 'sistema novo: neste computador, sem lembrar a entrada');
igual([o.semEntrar.senha, o.semEntrar.foi], [true, '/entrar?volta=%2F'], 'sem entrar, a visita cai na página de entrada, e a prova diz');
igual([o.entrada, o.olhar1.pede, o.olharErrou, o.olhar2.pede], [{ particao: 'trama-debug-loja', url: true }, 'senha', 'senha', ''], 'a página de entrada: pede senha, continua pedindo se ela errou, e para de pedir quando entrou');
igual(o.intruso, Array(2).fill('NÃO: Esta página não é a deste sistema.'), 'só a página aberta na sessão deste sistema é olhada');

/* ---------- a visita ---------- */
igual(o.dentro.map((v) => [v.titulo, v.status, v.senha, v.mini]), [['Painel', 200, false, true], ['Clientes', 200, false, true], ['Pedidos', 200, false, true]], 'a visita usa a entrada da pessoa, em duas janelas ao mesmo tempo');
igual([o.comeco, o.cheio, o.depoisDeParar], [{ vias: 2, limite: 60 }, 'NÃO: As janelas desta visita estão ocupadas.', 'NÃO: A visita parou.'], 'duas janelas por vez, e parou é parou');
igual([o.aba.senha, o.fora, o.sairNao], [false, 'NÃO: Só telas deste sistema.', 'NÃO: Esta tela encerra a sessão: não é visitada.'], 'a entrada que mora só na aba vai junto; de fora e de sair não abre');
igual([o.fotos, o.dentro.some((v) => v.inteira || v.guardado)], [['ffd8', 'ffd8', true], false], 'a foto grande vem do cofre quando a tela pede, e o que a aba guardou nunca vai para a tela do trama');

/* ---------- o que fica no disco ---------- */
igual([o.guardou, o.resultado, o.disco2.filter((f) => !f.startsWith('f-')), o.disco2.filter((f) => f.startsWith('f-')).length, o.fotoVelha, o.legivel], ['disco', '{"ok":1}', ['chave.bin', 'r-loja.bin', 'sistemas.bin'], 2, null, []], 'o resultado e as fotos dele no cofre, sem nada legível; foto que não é mais usada sai');
igual([o.semLembrar, o.lembrou, o.reaberto], [false, true, [['loja', true, true]]], 'a entrada só vai para o cofre se a pessoa pediu');
igual([o.voltou.titulo, o.voltou.senha, o.voltouAba, JSON.parse(o.local)], ['Clientes', false, false, ['escuro', 'Painel · Loja']], 'o trama fechou e abriu: ela continua dentro, com o que a aba e o navegador guardavam');
igual([o.saiuDisco, o.saiu.senha], [false, true], 'sair apaga a entrada da memória e do cofre');
igual([o.memoria, o.apagou, o.esvaziou], [[['chave.bin', 'sistemas.bin'], '{"ok":1}'], [['porta', 'prod', 'casa', 'fingida'], 'NÃO: Este sistema não está mais na lista.'], [[], []]], 'só na memória tira do disco; apagar um não mexe nos outros; apagar tudo não deixa nada');

/* ---------- a pessoa muda de ideia no meio da caça: na hora, um instante depois (a entrada já lida), e com a foto sendo gravada ---------- */
{ const FOTOS = ['f-meio/*.bin', 'f-meio/m-*.bin'], ANTES = [false, ['entrada-meio.bin', ...FOTOS, 'r-meio.bin']], m = o.meio ?? {};
  igual(m.lentos, [true, true, true], 'o computador do ensaio foi lento nos três pontos: ler a entrada, esquecer e gravar a foto');
  for (const e of [0, 120, 'foto']) {
    igual(m[`tirar ${e}`], [ANTES, []], `tirar da lista no meio da caça (${e}): não sobra arquivo nenhum do sistema`);
    igual(m[`sair ${e}`], [ANTES, [...FOTOS, 'r-meio.bin'], true], `sair da conta no meio da caça (${e}): a entrada não volta para o cofre, nem para a visita seguinte`);
    igual(m[`esquecer ${e}`], [ANTES, [...FOTOS, 'r-meio.bin'], false], `parar de lembrar no meio da caça (${e}): a entrada sai do cofre, e continua só na memória até fechar`);
    igual(m[`tudo ${e}`], [ANTES, []], `apagar tudo no meio da caça (${e}): não sobra arquivo nenhum do sistema`);
  } }

/* ---------- o endereço que leva a outro, a porta trocada, a pasta, a entrada em dois passos ---------- */
igual(o.leva, [true, [200, 'www/'], [200, 'www/clientes'], [200, 'www/'], [200, 'www/pedidos'], [200, 'www/'], [200, 'www/'], [200, 'www/clientes'], true, true], 'o endereço leva para www: a primeira visita aprende, e conferir de novo, continuar e abrir o app outra vez já vão direto para lá');
igual(o.duasFotos, [true, true, true, false, true], 'cada visita tem a sua foto: a de antes só sai quando ninguém mais usa');
igual(o.trocou, [null, false, undefined, undefined, []], 'trocar o endereço, nem que seja a porta, esquece o que era do outro, no cofre também');
igual(o.pasta, [200, 'NÃO: Só telas deste sistema.', 'NÃO: Só telas deste sistema.'], 'o sistema de teste numa pasta do endereço de verdade: a visita não sai da pasta');
igual(o.passos, { '/entrar': ['senha', false], '/passo/codigo': ['codigo', false], '/passo/caixinhas': ['codigo', false], '/passo/empresa': ['', false], '/passo/celular': ['', false], '/passo/token': ['codigo', false], '/passo/otc': ['codigo', false], '/': ['', true], '/clientes': ['', true], fora: ['', false] }, 'depois da senha pode vir um código, ou uma escolha: só a tela com o menu do sistema diz que a pessoa passou');

/* ---------- servidor com porteiro, produção, projeto deste computador ---------- */
igual([o.porta1.status, o.porta2, o.porta3.status], [401, [401, true], 200], 'usuário e senha do servidor: sem, errado (sem insistir) e certo');
igual([o.porta4, o.porta5, o.porta6], [401, 200, 401], 'sair da conta, ou tirar a senha, esquece a que o navegador guardou');
igual([o.prod, o.semPalavra, o.prodVias, o.prodAbre], ['producao', 'NÃO: Este é o sistema de verdade: a visita só começa com a sua palavra.', 1, true], 'produção: só com a palavra dela, uma janela por vez');
igual([o.casa, o.casaDeFora], ['persist:trama-local', 'trama-debug-fingida'], 'o projeto deste computador usa a entrada do Editor de telas; um endereço de fora nunca entra nessa sessão');
igual(o.disco?.memoria, [['trama-debug-disco', 200], [], []], '"só até fechar" vale também para um projeto deste computador: nem a entrada, nem a página, nem a resposta da API vão para o disco');
// no Windows, o arquivo dos cookies fica trancado enquanto o app está aberto: ali quem diz se a entrada ficou é a conferência com ele fechado
const presos = o.disco?.presos ?? [], aberto = (l) => l.filter((x) => !presos.includes('Cookies') || !['ENTRADA', 'OUTRO'].includes(x));
igual(presos.filter((x) => !/^(Cookies(-journal)?|LOCK|lockfile)$/.test(x)), [], 'com o app aberto, só os cookies e as travas podem estar presos: o resto foi lido');
igual(o.disco?.cifrado, [['persist:trama-local', 200], ['sessao'], aberto(['ABA', 'ENTRADA', 'OUTRO'])], 'no outro modo ele usa a entrada do Editor de telas, que fica no navegador do trama. A página e a resposta da API não ficam no disco depois da visita');
igual([o.disco?.tirou, o.disco?.saiu, o.disco?.voltou], [['sessao'], [[], ['outro']], ['sessao']], 'tirar do Debug não mexe na entrada do Editor; sair da conta tira a deste projeto, e só a dele');
igual(o.disco?.esvaziou, [0, aberto(['OUTRO']), null, []], 'apagar tudo tira a entrada, o que a aba guardava, a página e a resposta. A do outro projeto fica');
igual([fechado.marcas.filter((x) => x !== 'ABA'), fechado.presos], [['OUTRO'], []], 'com o app fechado, o disco confirma: a entrada deste projeto saiu, e a do outro continua lá');
igual([o.gravou, o.janelas], [[], 1], 'nada foi gravado nem encerrado, e não sobrou janela aberta');

if (erros.length) { console.error(`debug-motor: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}`); process.exit(1); }
if (presos.length) console.log(`presos com o app aberto: ${presos.join(', ')}`);
console.log(`debug-motor: ${n} conferências, tudo certo`);
