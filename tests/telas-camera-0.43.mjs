// Retratos das telas (0.43): a câmera de verdade. Uma janela do Electron que ninguém vê abre as telas de um projetinho que
// roda neste computador e fotografa. O que este ensaio prova, sem internet:
//  - a foto mostra a tela de verdade, com a animação de entrada terminada;
//  - nenhuma janela aparece, nem caixa de aviso, nem janela nova, e um arquivo que ia baixar não baixa;
//  - a página nunca sai deste computador: redirecionamento, script, formulário, meta e quadro embutido tentando trocar a
//    página inteira. O "site de fora" é um segundo servidor (127.0.0.2) que anota todo pedido que recebe;
//  - as telas difíceis não estragam a fila: a que manda imprimir, a que fecha a própria janela, a que trava, a que volta
//    no histórico e a que manda para a tela de sair.
// Uso: node tests/telas-camera-0.43.mjs [pasta para guardar as fotos]   (no Linux, dentro de xvfb-run)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const req = createRequire(import.meta.url), aqui = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-camera-')), saida = path.join(tmp, 'saida.json'), fotos = process.argv[2] ? path.resolve(process.argv[2]) : '';
if (fotos) fs.mkdirSync(fotos, { recursive: true });
let n = 0; const erros = [];
const certo = (v, m) => { n++; if (!v) erros.push(m); };
const igual = (a, b, m) => certo(JSON.stringify(a) === JSON.stringify(b), `${m}: veio ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`);
/** A cor da foto é a da página? O JPEG muda um pouco cada ponto. */
const cor = (rgb, hex, m) => { const e = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)); certo(!!rgb && rgb.every((v, i) => Math.abs(v - e[i]) <= 14), `${m}: veio ${JSON.stringify(rgb)}, esperado perto de ${JSON.stringify(e)}`); };

const filho = spawn(req('electron'), [path.join(aqui, 'apoio', 'telas-camera.cjs'), '--no-sandbox', `--user-data-dir=${path.join(tmp, 'dados')}`, `--saida=${saida}`, ...(fotos ? [`--fotos=${fotos}`] : [])], { stdio: ['ignore', 'ignore', 'pipe'] });
let disse = ''; filho.stderr.on('data', (d) => { disse = (disse + d).slice(-4000); });
const prazo = setTimeout(() => filho.kill(), 400_000);
const codigo = await new Promise((ok) => filho.on('exit', ok)); clearTimeout(prazo);
if (!fs.existsSync(saida)) { console.error(`A câmera não respondeu (saída ${codigo}).\n${disse}`); process.exit(1); }
const o = JSON.parse(fs.readFileSync(saida, 'utf8')), c = o.casos ?? {};
fs.rmSync(tmp, { recursive: true, force: true });

certo(!o.quebrou, `o ensaio quebrou: ${o.quebrou}`);
certo(!o.semFora, `não deu para subir o servidor que faz de site de fora: ${o.semFora}`);

/* ---------- a foto é a tela ---------- */
igual([c['/']?.foto, c['/']?.centro?.w, c['/']?.centro?.h, c['/']?.status], [true, 640, 400, 200], 'a tela inicial tem foto, do tamanho certo');
cor(c['/']?.centro?.rgb, '#c0392b', 'a foto da tela inicial tem a cor dela');
cor(c['/azul']?.centro?.rgb, '#1f4fd1', 'a foto de outra tela tem a cor dela');
igual(c['/']?.marca, 24 * 15 * 4, 'junto vai uma marca pequena, para saber depois se a tela mudou');
igual(c['/']?.chaves, ['jpg', 'marca', 'status'], 'da câmera só saem a foto, a marca e a resposta do servidor');
// numa janela só escondida a página quase não anima, e estas três cores sairiam erradas
cor(c['/animada']?.centro?.rgb, '#00aa00', 'a página anima como se estivesse aberta (o fundo trocou depois de 20 quadros)');
cor(c['/animada']?.a, '#0000ff', 'a animação de entrada terminou antes da foto');
cor(c['/animada']?.b, '#ffff00', 'a transição terminou antes da foto');
cor(c['/#topo']?.centro?.rgb, '#c0392b', 'o mesmo endereço com # carrega de novo');
cor(c['/ de novo']?.centro?.rgb, '#c0392b', 'o mesmo endereço duas vezes seguidas carrega de novo');

/* ---------- nada aparece e nada segura a fila ---------- */
igual(o.viu, [], 'nenhuma janela ficou visível nem ganhou o foco');
igual([o.pediuJanela, o.maisJanelas], [true, 1], 'uma janela só, mesmo com a página pedindo outra como se fosse um clique');
igual(o.calada, true, 'a janela da câmera está na lista das que não recebem permissão');
cor(c['/barulhenta']?.centro?.rgb, '#1e8449', 'avisos, janela nova e pedidos de permissão não seguram a foto');
certo((c['/barulhenta']?.ms ?? 1e9) < 6000, `a página barulhenta não demorou (${c['/barulhenta']?.ms} ms)`);
igual([c['/baixa']?.erro, c['/baixa']?.calado], ['Este endereço baixa um arquivo. Não é uma tela.', false], 'endereço que baixa arquivo não vira foto, e o recado diz por quê');
igual([c['/nao-existe']?.foto, c['/nao-existe']?.status], [true, 404], 'tela que não existe: a foto da página de erro e o 404');
cor(c['/lenta']?.centro?.rgb, '#8e44ad', 'um pedido que não termina nunca não impede a foto');
certo((c['/lenta']?.ms ?? 1e9) < 12000, `a tela com um pedido preso não espera o prazo inteiro (${c['/lenta']?.ms} ms)`);

/* ---------- dentro do computador, a página anda ---------- */
igual([c['/entra']?.foi, c['/entra']?.fora], ['/azul', undefined], 'redirecionamento para outra tela do projeto: conta onde parou');
cor(c['/entra']?.centro?.rgb, '#1f4fd1', 'e a foto é da tela em que parou');
igual([c['/entra-js']?.foi, c['/entra-js']?.fora], ['/azul', undefined], 'a página que troca de tela por conta própria (um login): conta onde parou');
cor(c['/entra-js']?.centro?.rgb, '#1f4fd1', 'e a foto é da tela em que parou, não da que ia embora');

/* ---------- para fora, nunca ---------- */
igual([c['/fora']?.foto, c['/fora']?.fora], [false, '127.0.0.2'], 'redirecionamento para fora: sem foto, e conta para onde ia');
igual([c['/fora-js']?.foto, c['/fora-js']?.fora], [true, '127.0.0.2'], 'script que manda para fora logo ao abrir: a foto é da tela, e conta para onde ia');
cor(c['/fora-js']?.centro?.rgb, '#555555', 'a foto é da tela do projeto, não do site de fora');
igual([c['/fora-depois']?.foto, c['/fora-depois']?.fora], [true, '127.0.0.2'], 'script que manda para fora um pouco depois');
cor(c['/fora-depois']?.centro?.rgb, '#777777', 'a foto continua sendo da tela do projeto');
igual(c['/fora-meta']?.fora, '127.0.0.2', 'a página que manda para fora por uma marca de atualização (meta)');
igual(c['/fora-form']?.fora, '127.0.0.2', 'formulário que se envia sozinho para fora');
igual(c['/quadro-topo']?.fora, '127.0.0.2', 'quadro embutido tentando trocar a página inteira');
cor(c['/quadro']?.centro?.rgb, '#d35400', 'um quadro embutido de outro site faz parte da tela');
// a prova que não depende do que a câmera conta: o que chegou de verdade ao servidor de fora
igual((o.pedidosFora ?? []).filter((u) => u !== '/embutido' && u !== '/favicon.ico'), [], 'o servidor de fora não recebeu nenhuma página inteira');
certo((o.pedidosFora ?? []).includes('/embutido'), 'o quadro embutido carregou (senão a prova de cima não vale)');
certo(/Só fotografo endereços deste computador/.test(String(o.naoLocal)), `endereço de fora nem chega a abrir: ${o.naoLocal}`);
igual(o.noFim, ['about:blank'], 'entre as fotos a janela fica em branco: nada de uma tela respinga na outra');

/* ---------- as telas difíceis ---------- */
{
  const d = o.dificeis ?? {};
  // mandar imprimir: a caixa de impressão do sistema seguraria a página (e apareceria na frente da pessoa)
  certo(d.imprime?.foto === true && (d.imprime?.ms ?? 1e9) < 6000, `a tela que manda imprimir ganha a foto sem esperar ninguém: ${JSON.stringify(d.imprime)}`);
  cor(d.imprime?.centro, '#16a085', 'e a foto é dela');
  cor(d['depois de imprimir']?.centro, '#1f4fd1', 'a tela seguinte sai certa');
  certo((d['depois de imprimir']?.ms ?? 1e9) < 6000, `e sem demora (${d['depois de imprimir']?.ms} ms)`);
  // fechar a própria janela: a foto sai, ou o recado diz o que houve; nada de erro cru, e a fila segue
  certo(d.fecha?.foto === true || /fechou a própria janela/.test(d.fecha?.erro ?? ''), `a tela que fecha a própria janela não derruba a câmera: ${JSON.stringify(d.fecha)}`);
  certo(!/destroyed/i.test(JSON.stringify(d)), `nenhum erro cru do Electron chega à pessoa: ${JSON.stringify(Object.entries(d).filter(([, v]) => /destroyed/i.test(v.erro ?? '')))}`);
  cor(d['depois de fechar']?.centro, '#1f4fd1', 'depois dela, a tela seguinte ganha a foto');
  // voltar no histórico: a tela anterior (ou a folha em branco) não vira o retrato desta
  cor(d.volta?.centro, '#f39c12', 'a tela que manda voltar é fotografada ela mesma');
  // a tela de sair: a câmera não vai até lá, nem por redirecionamento nem por script
  igual(o.pedidosSair ?? ['?'], [], 'nenhuma tela de sair foi aberta pela câmera');
  certo(d['manda-sair']?.foto !== true && /tela de sair/.test(d['manda-sair']?.erro ?? ''), `redirecionamento para a tela de sair: sem foto, com o motivo: ${JSON.stringify(d['manda-sair'])}`);
  certo(/tela de sair/.test(d['sair-js']?.erro ?? ''), `script que manda para a tela de sair: o motivo é dito: ${JSON.stringify(d['sair-js'])}`);
  // nem quando a página troca de endereço sem recarregar (um <Navigate to="/logout">): a janela para antes de a tela de sair montar
  for (const x of ['spa-sair', 'spa-sair-depois', 'spa-quadro']) certo(d[x]?.foto !== true && /tela de sair/.test(d[x]?.erro ?? '') && d[x].ms < 6000, `${x}: vai para a tela de sair sem recarregar, fica sem foto, com o motivo e sem demora: ${JSON.stringify(d[x])}`);
  certo(d['spa-azul']?.foto === true && d['spa-azul']?.foi === '/azul', `trocar de endereço sem recarregar, para outra tela, continua valendo: ${JSON.stringify(d['spa-azul'])}`);
  cor(d['spa-azul']?.centro, '#1f4fd1', 'e a foto é a da tela em que ela parou');
  cor(d['quadro-sair']?.centro, '#d35403', 'um quadro embutido com a tela de sair fica em branco, e a tela em volta ganha a foto');
  // o que a página escreve no próprio endereço não cresce sem limite na memória nem no disco
  certo(d.longa?.foto === true && (d.longa?.foiLetras ?? 1e9) <= 300, `um endereço enorme, escrito pela página, chega cortado: ${JSON.stringify(d.longa)}`);
  // a espera pela tela assentar não empresta um clique da pessoa à página
  cor(d.gesto?.centro, '#c0392c', 'a página não ganha um clique de mentira (não abre seletor de arquivo nem pede aparelho)');
  // travar: o prazo vale só para ela, e a seguinte abre numa janela nova
  certo(d.trava?.foto !== true && d.trava?.lento === true, `a tela que trava dá o recado de demora: ${JSON.stringify(d.trava)}`);
  cor(d['depois de travar']?.centro, '#1f4fd1', 'a tela seguinte não herda a trava');
  certo((d['depois de travar']?.ms ?? 1e9) < 8000, `e abre sem esperar o prazo de novo (${d['depois de travar']?.ms} ms)`);
  certo(Object.values(d).every((v) => v.janelas <= 1), `em nenhum momento há mais de uma janela: ${JSON.stringify(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.janelas])))}`);
}

/* ---------- o projeto parou ---------- */
igual(o.desligado, { erro: 'A tela não abriu (ERR_CONNECTION_REFUSED).', calado: true }, 'projeto desligado: o erro vem calado, para a fila desistir');
igual(o.depoisDeFechar, 0, 'no fim a janela fecha');

if (erros.length) { console.error(`telas-camera: ${erros.length} de ${n} falharam\n - ${erros.join('\n - ')}`); process.exit(1); }
console.log(`telas-camera: ${n} conferências, tudo certo`);
