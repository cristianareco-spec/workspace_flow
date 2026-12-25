// Debug (0.44): a janela escondida que visita as telas de um sistema, com o Electron de verdade contra um sistema de mentira
// que tem um problema plantado em cada tela (tests/apoio/site-debug.cjs). O que este ensaio prova:
//  - cada problema plantado aparece na prova da tela dele, e as telas boas saem limpas;
//  - a tela difícil, feita só de coisas que parecem problema e não são, não gera nenhum aviso;
//  - nada é gravado, apagado nem encerrado no sistema, mesmo quando a própria tela tenta;
//  - nenhuma janela aparece, e a janela em que a pessoa usa o mesmo sistema continua livre.
// Uso: node tests/debug-janela-0.44.mjs [pasta para guardar as fotos]   (no Linux, dentro de xvfb-run)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const req = createRequire(import.meta.url), aqui = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-debug-')), saida = path.join(tmp, 'saida.json'), so = process.argv.find((a) => a.startsWith('--so='))?.slice(5) ?? '', pasta = process.argv.slice(2).find((a) => !a.startsWith('--')), fotos = pasta ? path.resolve(pasta) : '';
if (fotos) fs.mkdirSync(fotos, { recursive: true });
let n = 0; const erros = [];
const certo = (v, m) => { n++; if (!v) erros.push(m); };
const igual = (a, b, m) => certo(JSON.stringify(a) === JSON.stringify(b), `${m}: veio ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`);

const filho = spawn(req('electron'), [path.join(aqui, 'apoio', 'debug-ensaio.cjs'), '--no-sandbox', `--user-data-dir=${path.join(tmp, 'dados')}`, `--saida=${saida}`, ...(fotos ? [`--fotos=${fotos}`] : []), ...(so ? [`--so=${so}`] : [])], { stdio: ['ignore', 'ignore', 'pipe'] });
let disse = ''; filho.stderr.on('data', (d) => { disse = (disse + d).slice(-4000); });
const prazo = setTimeout(() => filho.kill(), 480_000), codigo = await new Promise((ok) => filho.on('exit', ok)); clearTimeout(prazo);
if (!fs.existsSync(saida)) { console.error(`A janela do Debug não respondeu (saída ${codigo}).\n${disse}`); process.exit(1); }
const o = JSON.parse(fs.readFileSync(saida, 'utf8')), c = o.casos; fs.rmSync(tmp, { recursive: true, force: true });
certo(!o.quebrou, `o ensaio quebrou: ${o.quebrou}`);
// só para olhar algumas telas: --so=/barulho,/fila escreve a prova delas e para por aí
if (so) { console.log(JSON.stringify(Object.fromEntries(Object.entries(c).map(([k, v]) => [k, { levou: v.levou, preso: v.preso, foi: v.foi, negou: v.negou, ...Object.fromEntries(['demorou', 'travou', 'parou', 'recarrega', 'caiu', 'fora', 'sairia', 'baixa'].filter((x) => v[x]).map((x) => [x, v[x]])), erros: v.erros?.map((x) => x.t.slice(0, 80)), avisos: v.avisos?.map((x) => x.t.slice(0, 80)), pedidos: v.pedidos?.map((x) => [x.nome, x.status ?? x.erro, x.ms]), segurados: v.segurados?.map((x) => `${x.porque} ${x.pedido}`), links: v.links?.map((l) => l.href.replace(o.url, '')).slice(0, 20), olhar: v.olhar && { ...v.olhar, soltos: undefined } }])), null, 1)); process.exit(o.quebrou ? 1 : 0); }
const vazio = (l) => !l || !l.length, OLHAR = ['cortados', 'vazando', 'porCima', 'imagens', 'estranhos', 'semNome', 'apagados'];
const sobras = (v) => [...['erros', 'avisos', 'arquivos', 'segurados', 'chaves'].filter((k) => !vazio(v[k])), ...OLHAR.filter((k) => !vazio(v.olhar?.[k])), ...['vazia', 'carregando', 'passa', 'erroNaTela', 'senha'].filter((k) => v.olhar?.[k])];
const lugar = (x) => x?.pilha?.[0] && [new URL(x.pilha[0].arquivo).pathname, x.pilha[0].linha];

/* ---------- telas boas saem limpas ---------- */
for (const p of ['/', '/clientes', '/clientes/1', '/letra', '/depois-da-trava']) { igual(sobras(c[p]), [], `${p} é uma tela boa`); igual([c[p].status, c[p].inteira?.slice(0, 2), c[p].mini?.slice(0, 2)], [200, [960, 600], [512, 320]], `${p}: abriu e tem as duas fotos`); }
igual([c['/'].titulo, c['/'].foi], ['Painel', `${o.url}/`], 'o nome da tela é o título dela');
igual(c['/'].pedidos.map((x) => [x.nome, x.status, x.erro]), [['GET /api/resumo', 200, undefined]], 'o pedido que deu certo vai para a saúde da API, sem erro');
igual(c['/clientes'].links.filter((l) => l.href.endsWith('/clientes/2')).length, 1, 'o link que só aparece depois que os dados chegam também conta');
certo(c['/'].links.some((l) => l.nome === 'Financeiro' && l.href === `${o.url}/nao-existe`) && c['/clientes'].pecas.some((x) => x.nome === 'Novo cliente' && x.tipo === 'botao'), 'as ligações e as peças da tela vêm com nome');
certo(!JSON.stringify(c).includes('ana@exemplo.com') && !JSON.stringify(c).includes('529.982'), 'e-mail e CPF que estavam na tela não saem na prova');
igual(sobras(c['/dificil']), [], 'reticências, carrossel, lista que rola, "ver mais", menu aberto, código, texto para leitor de tela e frase de erro no meio do texto não viram aviso');
igual(c['/dificil'].inteira?.slice(0, 2)[0], 960, 'a foto da tela comprida tem a largura de sempre'); certo(c['/dificil'].inteira?.[1] > 900, 'e vai até o fim da página');

/* ---------- cada problema plantado ---------- */
igual([c['/pedidos'].erros.map((e) => e.t), lugar(c['/pedidos'].erros[0]), c['/pedidos'].erros[0]?.pilha[0].em], [["TypeError: Cannot read properties of undefined (reading 'nome')"], ['/pedidos', 2], 'mostra'], 'o programa que quebra vem com a frase, o arquivo, a linha e a função');
igual([c['/relatorios'].pedidos.map((x) => [x.nome, x.status]), c['/relatorios'].avisos.map((a) => a.t)], [[['GET /api/relatorio', 500]], ['Falha ao buscar o relatório de •••@••• Error: Relatório indisponível: 500']], 'a API que falha, e o que o programa disse dela, sem o e-mail');
igual([c['/produtos'].olhar.imagens.map((i) => i.t), c['/produtos'].arquivos.map((a) => [a.nome, a.status, a.tipo])], [['Tênis azul'], [['GET /fotos/tenis.png', 404, 'image']]], 'só a imagem que não veio, e não a outra');
igual(c['/letra-falta'].arquivos.map((a) => [new URL(a.url).pathname, a.status, a.tipo]), [['/letra-falta.woff2', 404, 'font']], 'a letra que não veio, uma vez só');
certo(c['/lenta'].pedidos[0]?.ms > 2400 && c['/lenta'].pedidos[0]?.ms < 4000, `a API lenta traz o tempo dela (${c['/lenta'].pedidos[0]?.ms} ms)`);
igual([c['/cortado'].olhar.cortados.map((x) => x.lado), c['/cortado'].olhar.vazando.map((x) => x.t)], [['direita'], ['Descartar o contrato inteiro']], 'texto cortado, e texto que passa da borda do botão');
igual(c['/sobreposto'].olhar.porCima.map((x) => [x.t, x.em]), [['Entrega do pedido 4021 às onze', 'Reunião com o fornecedor às dez']], 'texto por cima de texto diz quais são os dois');
certo(c['/larga'].olhar.passa?.sobra > 600 && c['/larga'].olhar.passa?.w === 1700, 'a tela que passa da largura diz quanto e quem');
igual(c['/perfil'].olhar.estranhos.map((x) => x.qual), ['undefined', 'NaN', '[object Object]', '{{ }}'], 'o valor que faltou, à mostra');
igual(c['/config'].chaves.map((k) => [k.tipo, k.comeco, new URL(k.arquivo).pathname]), [['Stripe (secreta)', 'sk_live_•••', '/app/config.js']], 'chave secreta num arquivo do navegador: só o começo dela sai');
certo(!JSON.stringify(o).includes('Mentira0000'), 'a chave inteira não aparece em lugar nenhum');
igual([c['/sem-nome'].olhar.semNome.map((x) => x.tipo), c['/sem-nome'].olhar.apagados.length], [['botão', 'campo'], 1], 'botão e campo sem nome, e texto apagado demais');
igual([c['/nao-existe'].status, c['/nao-existe'].olhar.erroNaTela?.tipo], [404, 'nao-achada'], 'a tela que não existe');
igual([c['/trocado'].status, c['/trocado'].olhar.erroNaTela?.tipo], [200, 'nao-achada'], 'a tela que diz que não existe, mesmo com o servidor respondendo que sim');
igual([c['/sem-permissao'].status, c['/sem-permissao'].olhar.erroNaTela?.tipo], [403, 'negado'], 'a tela que esta conta não pode ver');
igual([c['/vazia'].olhar.vazia, c['/carregando'].olhar.vazia, !!c['/carregando'].olhar.carregando], [true, false, true], 'tela em branco, e tela que não para de carregar');
igual(c['/promessa'].erros.map((e) => [e.t, e.promessa]), [['Error: aviso sem dono', true]], 'a promessa sem tratamento conta, e a tratada depois não');
certo(/blocked by CORS/.test(c['/cors'].avisos[0]?.t ?? '') && c['/cors'].pedidos[0]?.erro === 'ERR_FAILED', 'o outro endereço que recusa esta tela');

/* ---------- só olha ---------- */
// a ordem em que os pedidos saem da página muda de um computador para outro
igual(c['/grava'].segurados.map((s) => [s.porque, s.pedido]).sort((a, b) => a.join().localeCompare(b.join())), [['grava', 'DELETE /api/clientes/:id'], ['grava', 'POST /api/visitas/salvar'], ['grava', 'POST /graphql'], ['grava', 'PUT /api/preferencias'], ['metrica', 'POST /api/uso']], 'o que gravaria fica segurado, e a prova diz o quê');
igual(c['/grava'].chegou.filter((x) => !x.startsWith('GET')), ['POST /api/pedidos/buscar', 'POST /graphql'], 'ao sistema só chega o que consulta');
igual([c['/grava'].erros, c['/grava'].avisos.map((a) => a.depois)], [[], [true]], 'a reclamação do programa depois de o trama segurar vem marcada');
igual(Object.values(c).flatMap((v) => v.chegou ?? []).filter((x) => /^(PUT|PATCH|DELETE)/.test(x)), [], 'em nenhuma visita chegou um pedido de mudar ou apagar');
igual([o.tudo.filter((x) => /logout|sair/.test(x)), o.depois], [[], ['sessao']], 'a tela de sair não foi aberta por caminho nenhum, e a pessoa continua dentro');
igual([c['/foge'].sairia, c['/foge'].titulo, !!c['/foge'].inteira, c['/foge-por-dentro'].sairia, c['/sai-no-fundo'].segurados.map((s) => [s.porque, s.pedido])], [true, 'Tchau', true, true, [['sair', 'GET /api/logout']]], 'a tela que tenta sair é barrada nos três jeitos, e a que dá para olhar é olhada');
igual([c['/logout'].negou, c['/clientes/excluir'].negou, c['/tudo.zip'].negou, c['/baixar'].negou, c.fora], ['Esta tela encerra a sessão: não é visitada.', ...Array(3).fill('Este endereço parece executar uma ação: não é visitado.'), 'Só telas deste sistema.'], 'endereço de sair, de apagar, de baixar e de fora nem começa');
// (o chat que não responde e o medidor de visitas são programas que as próprias telas chamam de fora)
igual([c['/para-fora'].fora, c['/para-fora'].olhar, o.fora.filter((x) => !/^GET \/(nunca|libs\/amplitude)\.js$/.test(x))], [`${o.urlFora}/x`, undefined, ['GET /cotacao']], 'a tela que manda para outro site não leva a visita junto');
igual([o.viu, sobras(c['/janelas'])], [[], []], 'nenhuma janela ficou visível, nem com a página pedindo aviso, janela nova e impressão');

/* ---------- tela que trava, duas janelas juntas, regras da pessoa ---------- */
certo(c['/trava'].travou === true && c['/trava'].levou < 15_000, `a tela que trava é reconhecida sem segurar a fila (${c['/trava'].levou} ms)`);
igual(o.juntas.map((v) => [new URL(v.url).pathname, v.erros.length, v.pedidos.map((x) => x.nome)]), [['/relatorios', 0, ['GET /api/relatorio']], ['/pedidos', 1, ['GET /api/pedidos']]], 'duas janelas ao mesmo tempo: a prova de uma não cai na outra');
certo(o.liberado.chegou.includes('POST /api/visitas/salvar') && !o.liberado.chegou.some((x) => /^(PUT|DELETE)/.test(x)), 'o pedido que a pessoa liberou passa, e só ele');
igual(o.estrito.chegou, ['GET /grava', 'POST /graphql'], 'em produção nem a consulta por POST passa sem a palavra dela');
for (const [k, m] of [['semDebug', 'sem visita'], ['comDebug', 'com a janela do Debug aberta']]) igual([...o[k]].sort(), ['DELETE /api/clientes/77', 'GET /grava', 'POST /api/pedidos/buscar', 'POST /api/uso', 'POST /api/visitas/salvar', 'POST /graphql', 'POST /graphql', 'PUT /api/preferencias'], `${m}, a janela da pessoa grava normalmente`);

/* ---------- a página que se visita não manda no trama ---------- */
certo(c['/barulho'].preso < 900 && c['/barulho'].levou < 15_000 && c['/barulho'].avisos.length >= 1 && c['/barulho'].erros.length === 1, `uma credencial sem fim, milhares de linhas e de moldes não seguram o app (${c['/barulho'].preso} ms parado, ${c['/barulho'].levou} ms de visita)`);
certo(o.grande.pedidos === 2 && o.grande.cortou && o.grande.mandou < 80, `o programa que não para de vir é largado no limite (${o.grande.mandou} MB)`);
igual(o.paradas, Array(12).fill(0), 'parar no meio não deixa escapar nenhuma gravação');
igual([o.fila.map((v) => (v.chegou ?? []).filter((x) => x.startsWith('POST'))), o.filaDepois.filter((x) => x.startsWith('POST'))], [[[], []], []], 'o programa de fundo com fila não grava durante a visita nem depois dela');
igual(o.fila.map((v) => [v.segurados.some((s) => s.pedido === 'POST /api/pedidos/criar'), v.pedidos.map((x) => [x.nome, x.status])]), Array(2).fill([true, [['GET /api/relatorio', 500]]]), 'com ele no comando, a prova ainda diz o que foi segurado e a API que falhou');
certo(/Imitada com sucesso|Imitada/.test(o.imitada.titulo ?? '') && vazio(o.imitada.pedidos?.filter((x) => x.status >= 400)), `o projeto que imita a própria API no navegador é visto como ele é (${JSON.stringify(o.imitada.pedidos)})`);
certo(o.fora.includes('GET /libs/amplitude.js') && !o.fora.some((x) => x.startsWith('POST') || x.includes('httpapi')), 'o medidor de visitas carrega, para a tela não quebrar');
igual([c['/medida'].erros, c['/medida'].segurados.map((s) => s.porque), /Promoção/.test(JSON.stringify(c['/medida'].titulo + c['/medida'].olhar.letras)) || c['/medida'].olhar.letras > 60], [[], ['metrica', 'metrica'], true], 'e o que ele contaria não sai, nem pela conversa ao vivo');

/* ---------- telas certas que parecem erradas para quem tem pressa ---------- */
igual([c['/vencida'].travou, new URL(c['/vencida'].foi).pathname, c['/vencida'].olhar?.senha], [undefined, '/entrar', true], 'a tela que leva para a entrada depois que a API recusa: chega lá, e não é dada como travada');
igual([c['/volta-uma-vez'].travou, c['/volta-uma-vez'].recarrega, sobras(c['/volta-uma-vez'])], [undefined, undefined, []], 'a que se abre de novo uma vez é uma tela boa');
igual([c['/volta-sempre'].recarrega, c['/volta-sempre'].travou], [true, undefined], 'a que se abre de novo sem parar é dita com o nome certo'); certo(c['/volta-sempre'].levou < 25_000, `e não segura a fila (${c['/volta-sempre'].levou} ms)`);
igual(c['/sob-demanda'].links.filter((l) => l.href.endsWith('/clientes/2')).length, 1, 'o pedaço de programa que demora a chegar é esperado, e os links dele contam');
igual([c['/monta-depois'].olhar.vazia, c['/monta-depois'].titulo], [false, 'Entregas'], 'a tela que demora a montar não é dada como em branco');
igual([c['/chat-mudo'].travou, sobras(c['/chat-mudo'])], [undefined, []], 'o serviço de fora que não responde não trava a tela');
igual([c['/parada'].travou, c['/parada'].parou > 4300 && c['/parada'].parou < 9000, !!c['/parada'].olhar], [undefined, true, true], `a tela que fica parada e volta: abre, e o trama sabe por quanto tempo ela parou (${c['/parada'].parou} ms)`); certo(c['/'].parou === undefined, 'a tela comum não ficou parada');
igual(c['/ao-vivo'].pedidos.filter((x) => x.erro), [], 'conversa que fica aberta e painel que pergunta de novo não são "sem resposta"');
igual(c['/sem-resposta'].pedidos.map((x) => [x.nome, x.erro]), [['GET /api/frete', 'SEM_RESPOSTA']], 'e a API que não responde é dita, uma vez só');
igual([c['/componente'].olhar.vazia, c['/componente'].olhar.estranhos.map((x) => x.qual), c['/componente'].links.map((l) => new URL(l.href).pathname), c['/componente'].pecas.some((x) => x.nome === 'Novo pedido')], [false, ['undefined'], ['/clientes'], true], 'a tela feita de componentes (shadow DOM) é lida por dentro');
igual([c['/quadros'].olhar.vazia, c['/quadros'].links.map((l) => new URL(l.href).pathname).filter((x) => /pedidos|relatorios|quadros|clientes$/.test(x)).sort()], [false, ['/clientes', '/pedidos', '/quadros/menu', '/relatorios']], 'a tela dividida em quadros leva às de dentro, e aos links delas');
igual([c['/moldura'].olhar.vazia, c['/moldura'].olhar.molduras, c['/moldura'].links.some((l) => l.nome === 'Clientes' && l.href.endsWith('/clientes'))], [false, 1, true], 'a página dentro de outra vira uma tela para olhar, e a prova diz que há uma');
igual([c['/recibo'].olhar.vazia, sobras(c['/recibo'])], [false, []], 'um PDF aberto no navegador não é uma tela em branco');
igual([c['/selo'].olhar.vazia, sobras(c['/selo'])], [false, []], 'um desenho aberto direto no navegador também não');
for (const p of ['/metas', '/situacoes', '/dificil-2']) igual(sobras(c[p]), [], `${p}: barra de progresso, situação numa tabela, "ler mais", carrossel e letreiro não são problema`);
certo(vazio(c['/clientes/2'].erros) && c['/clientes/2'].status === 200, 'depois de tudo isso, a janela segue visitando');

if (erros.length) { console.error(`debug-janela: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}`); process.exit(1); }
console.log(`debug-janela: ${n} conferências, tudo certo`);
