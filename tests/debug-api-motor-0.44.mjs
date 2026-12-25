// Debug (0.44): o motor da API (electron/debug-api.cjs), com o Electron de verdade contra uma API de mentira. O que este ensaio prova:
//  - acha a descrição sozinho, ou pela página de documentação, com a entrada da pessoa;
//  - só lê: nada é gravado, a sessão não é encerrada e nenhuma chamada sai do endereço ligado;
//  - usa a entrada das telas (cookie e ficha) ou a chave que a pessoa deu, que mora no cofre e só vai para a API dela;
//  - a resposta fica no motor: para a tela só vão a conclusão e o identificador de um registro.
// Uso: node tests/debug-api-motor-0.44.mjs   (no Linux, dentro de xvfb-run)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const req = createRequire(import.meta.url), aqui = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-debug-api-')), saida = path.join(tmp, 'saida.json');
let n = 0; const erros = [];
const igual = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) erros.push(`${m}: veio ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`); };
const filho = spawn(req('electron'), [path.join(aqui, 'apoio', 'debug-api-motor.cjs'), '--no-sandbox', `--user-data-dir=${path.join(tmp, 'perfil')}`, `--dados=${path.join(tmp, 'dados')}`, `--saida=${saida}`], { stdio: ['ignore', 'ignore', 'pipe'] });
let disse = ''; filho.stderr.on('data', (d) => { disse = (disse + d).slice(-4000); });
const prazo = setTimeout(() => filho.kill(), 200_000), codigo = await new Promise((ok) => filho.on('exit', ok)); clearTimeout(prazo);
if (!fs.existsSync(saida)) { console.error(`O motor da API não respondeu (saída ${codigo}).\n${disse}`); process.exit(1); }
const o = JSON.parse(fs.readFileSync(saida, 'utf8')); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
igual(o.quebrou, undefined, 'o ensaio foi até o fim');

/* ---------- achar a descrição ---------- */
igual([typeof o.antes.olhei, o.antes.titulo, o.trancada], ['number', undefined, { status: 200, outra: true }], 'antes de entrar, a descrição trancada não aparece');
igual(o.achou, { url: '/swagger/v1/swagger.json', titulo: 'API do ensaio' }, 'dentro, ele acha sozinho num lugar de costume');
igual([o['ler docs'], o['ler guardada/openapi.json']], [{ url: '/guardada/openapi.json', titulo: 'API do ensaio' }, { url: '/guardada/openapi.json', titulo: 'API do ensaio' }], 'pela página de documentação ou direto, com a entrada da pessoa');
igual([o['ler express'], o['ler spring']], [{ url: '/swagger-ui-init.js', titulo: 'Com "aspas" e { chave }' }, { url: '/escondida', titulo: 'API do ensaio' }], 'escrita dentro do programa da página, ou atrás de um arquivo de configuração');
igual([o['ler redoc-page'], o['ler nada']], [{ status: 200, outra: true }, { status: 404 }], 'uma página que aponta para outro endereço não leva o trama para lá');
igual([o['ler scalar'], o['ler exportada/export/openapi.json']], [{ url: '/guardada/openapi.json', titulo: 'API do ensaio' }, { url: '/exportada/export/openapi.json', titulo: 'API do ensaio' }], 'outra página de documentação, e uma descrição que se baixa: ler é só ler');
igual(o.lerAge, Array(3).fill('NÃO: Este endereço parece executar uma ação: não é aberto.'), 'um endereço que apaga, aprova ou encerra a sessão não é lido, nem colado pela pessoa');
igual([o.agiu, o.parouDeLer], [[], true], 'a procura não segue os botões da página, e para quando a folha fecha');
igual(o.enderecoRuim.map((x) => x.split('. ')[0]), Array(2).fill('NÃO: Este endereço de API não serve'), 'arquivo do computador e endereço com senha não são abertos');

/* ---------- chamar ---------- */
igual([o.comeco, o.ms], [{ chave: false, fresca: false }, 'number'], 'a conferência começa sabendo se tem chave e se a entrada das telas é nova');
igual(o.lista, { status: 200, difere: [{ campo: 'pagina', que: 'falta', promete: 'algo' }, { campo: 'total', que: 'tipo', promete: 'texto', veio: 'numero' }, { campo: 'itens[].cpf', que: 'falta', promete: 'algo' }, { campo: 'itens[].criado_em', que: 'tipo', promete: 'numero', veio: 'texto' }], comparou: true, ids: { id: '41' }, outro: { id: '42' } }, 'onde a resposta não bate com a descrição, só com nomes e tipos, e um registro para abrir em seguida');
igual(o.uma, { status: 200, difere: [{ campo: 'telefone', que: 'tipo', promete: 'texto', veio: 'numero' }], comparou: false, aberta: false }, 'campo vazio não é erro, e a chamada está fechada como devia');
igual([o.pagina, o.paginaMesmo, o.cai, o.negado, o['nao-tem']], [{ status: 200, pagina: true }, { status: 200 }, { status: 500 }, { status: 403 }, { status: 404 }], 'uma página no lugar dos dados é estranha, a não ser que a descrição diga; o resto é o que o servidor disse');
igual([o['para-entrar'], o['para-fora'], o['para-sair'], o['para-certa']], [{ status: 200, foi: '/entrar', pede: true }, { status: 302, foi: 'FORA/x', pede: true }, { status: 302, foi: '/logout' }, { status: 200, foi: '/api/clientes', ids: { id: '41' }, outro: { id: '42' }, aberta: false }], 'o que manda entrar, o que manda para fora, o que encerraria a sessão (e não é seguido) e o que só mudou de lugar');
igual([o.enorme, o['ao-vivo'], o.corta.erro !== undefined], [{ status: 200, grande: true }, { status: 200 }, true], 'resposta enorme ou que não termina não prende, e a cortada no meio é erro');
igual(o.abre, { cortada: { quebrada: true }, aviso: { quebrada: true }, 'tipo-errado': { comparou: true, ids: { id: '41' }, outro: { id: '42' } }, protegida: { comparou: true, ids: { id: '41' }, outro: { id: '42' } }, planilha: {}, linhas: {}, nula: { comparou: false }, vazia: { comparou: false }, meia: { comparou: false }, clientes: { comparou: true, ids: { id: '41' }, outro: { id: '42' } }, 'clientes sem descrição': { ids: { id: '41' }, outro: { id: '42' } }, enorme: { grande: true } }, 'só diz que os campos batem quando comparou: a resposta cortada é defeito, e a vazia, a grande e a planilha não provam nada');
igual(o.qual, { produtos: { ids: { id: '9' }, outro: { id: '10' } }, vendas: { ids: { id: '77' } }, compras: {}, trocas: {}, avulsas: { ids: { id: '3' } }, acessos: { ids: { dono_id: '5' } } }, 'o registro sai da lista certa: se ela veio vazia, de nenhuma. Na dúvida entre duas, vai um só. E uma chave nunca vira endereço');
igual(o.portas, { aberta: true, 'aberta-vazia': 'não tentou', 'aberta-hora': true, esconde: false, clientes: false }, 'a porta está aberta quando os mesmos dados saem sem entrada nenhuma; "faça login" com 200 não conta, e uma resposta vazia não prova nada'); igual(o.naoDisse, false, 'e só quando a descrição diz que ela é fechada');
igual(o.naoPode, ['NÃO: Esta chamada parece executar uma ação: não é feita.', 'NÃO: Esta chamada parece executar uma ação: não é feita.', 'NÃO: Só a API deste sistema.', 'NÃO: Só a API deste sistema.', 'NÃO: A visita parou.'], 'sair, exportar, outro endereço, fora da API e sem tíquete: nada disso é chamado');
igual([o.juntas, o.parou], [[200, 200, 'NÃO: A API já está sendo conferida.'], 'NÃO: A visita parou.'], 'dois pedidos por vez, e parou é parou');

/* ---------- a entrada ---------- */
igual([o.comecoFora, o.semFicha], [{ chave: false, fresca: false }, 401], 'noutro endereço, sem a ficha da tela, a API recusa');
igual([o.tela, o.comFicha, o.fresca], [{ status: 200, foto: false, pedidos: [200], ficha: false }, { status: 200, ids: { id: 'P-9' }, aberta: false }, { chave: false, fresca: true }], 'uma tela aberta basta para aprender a ficha e a empresa, e elas não vão para a tela do trama');
igual([o.fichaDisco1, o.fichaDisco2, o.cookieFora], [0, 1, false], 'a ficha só vai para o cofre se a pessoa pediu para lembrar, e o cookie de um endereço não vai para o outro');
igual([o.chaveRuim.map((x) => x.slice(0, 26)), o.semChave, o.guardou, o.comChave], [['NÃO: Este nome de cabeçalh', 'NÃO: Esta chave não serve.'], false, 'disco', [true, { status: 200, ids: { id: '7' }, aberta: false }]], 'com a chave que a pessoa deu');
igual([o.chaveNaLista, o.outraCasa, o.chaveReaberta], [false, [false, 200, false], [true, 200]], 'a chave não volta para a tela, não vai para outro endereço, e continua no cofre quando o trama reabre');
igual([o.legivel, o.chaveDisco, o.esqueceu], [[], true, [false, false]], 'nada legível no disco, e esquecer apaga');

/* ---------- a de verdade ---------- */
igual([o.semPalavra, o.prodVias, o.prodPedidos], ['NÃO: Esta API é a de verdade: a visita só começa com a sua palavra.', 1, 1], 'tela de teste com a API de verdade: só com a palavra, um pedido por vez, e nenhum sem entrada');
igual(o.procurarProd, 'NÃO: Este é o sistema de verdade: procurar nele só com a sua palavra.', 'procurar no de verdade também pede a palavra');
igual([o.lerProd, o.lerProdPediu], [Array(3).fill('NÃO: Este é um endereço de verdade: ler nele só com a sua palavra.'), 0], 'e ler num endereço de verdade também, colado ou guardado da outra vez: sem a palavra, nenhum pedido sai');
igual([typeof o.lerProdSim.olhei, o.picoProd, o.picoTeste > 1], ['number', 1, true], 'com a palavra, um pedido por vez; no de teste, alguns ao mesmo tempo');
igual([o.metodos.sort(), o.posts, o.saiu, o.sobrou], [['GET', 'POST'], ['POST /entrar'], false, []], 'de tudo o que chegou, só a pessoa gravou, ao entrar; ninguém saiu da conta; e tirar o sistema da lista não deixa nada');

if (erros.length) { console.error(`debug-api-motor: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}`); process.exit(1); }
console.log(`debug-api-motor: ${n} conferências, tudo certo`);
